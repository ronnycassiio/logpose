"""Load a lightweight campaign overview across the connected ad accounts."""
import asyncio
from datetime import date, datetime, time, timedelta
import logging

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from api.auth.deps import get_current_user
from api.campaigns.list import _apply_vturb_stats, _build_unidentified, _get_fb_transactions
from api.campaigns.merge import merge_campaigns
from api.dashboard.financial_rules import CampaignProfit
from database.core.connection import get_db
from database.core.timezone import SP_ZONE, today_sp
from database.models.campaign_action import ActionType, CampaignAction
from database.models.facebook_account import FacebookAccount
from integrations.meta_ads.cache import build_cache_key, get_cached, set_cached
from integrations.meta_ads.client import MetaAuthError
from integrations.meta_ads.service import MetaAdsService
from integrations.vturb.plays_by_utm import fetch_vturb_stats_by_campaign

router = APIRouter(prefix="/campaigns", tags=["campaigns"])
logger = logging.getLogger(__name__)


# O registro de atividades da Meta é paginado; em períodos longos a veiculação já basta.
MAX_ACTIVITY_LOG_DAYS = 7


def _occurred_on(value: str | None, day: date, end: date | None = None) -> bool:
    """O instante caiu no dia (ou entre ``day`` e ``end``), no calendário de São Paulo."""
    try:
        instant = datetime.fromisoformat(value) if value else None
        return bool(instant and instant.tzinfo and day <= instant.astimezone(SP_ZONE).date() <= (end or day))
    except ValueError:
        return False


def _active_in_period(campaign, start: date, end: date, today: date, changed: set[str]) -> bool:
    """A campanha rodou, foi ligada ou foi pausada dentro do período escolhido."""
    if campaign.spend or campaign.impressions or campaign.clicks or campaign.id in changed:
        return True
    if not start <= today <= end:
        return False
    return campaign.status == "active" or (
        campaign.status == "paused" and _occurred_on(campaign.created_time, today)
    )


async def _status_changes(service: MetaAdsService, business_id: str | None, first: date, last: date) -> set[str]:
    client = service.client
    key = build_cache_key(client.account_id, "campaign-status-changes", first.isoformat(), last.isoformat())
    if (cached := get_cached(key)) is not None:
        return cached

    start = datetime.combine(first, time.min, SP_ZONE)
    end = datetime.combine(last + timedelta(days=1), time.min, SP_ZONE)
    params = {
        "category": "CAMPAIGN",
        "since": int(start.timestamp()),
        "until": int(min(end, datetime.now(SP_ZONE)).timestamp()),
        "fields": "event_type,event_time,object_id",
        "limit": "100",
    }
    if business_id:
        params["business_id"] = business_id
    try:
        events = await asyncio.wait_for(client._get_all_pages(
            f"{client.account_id}/activities", params, require_complete=True,
        ), timeout=3)
    except (TimeoutError, httpx.HTTPError, MetaAuthError):
        # Avoid retrying an unavailable history edge for every date filter or tab.
        set_cached(key, set(), 90)
        return set()
    changed = {
        str(event["object_id"]) for event in events
        if event.get("object_id") and _occurred_on(event.get("event_time"), first, last)
        and event.get("event_type") in {
            "update_campaign_run_status", "update_campaign_status", "update_campaign_group_status",
            "update_campaign_group_run_status",
        }
    }
    set_cached(key, changed, 120)
    return changed


@router.get("/workspace")
async def campaign_workspace(
    date_start: date,
    date_end: date,
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    if date_end < date_start:
        raise HTTPException(422, "O fim do período deve ser igual ou posterior ao início.")
    start, end = date_start.isoformat(), date_end.isoformat()
    today = today_sp()
    changed_here = {
        row[0] for row in db.query(CampaignAction.entity_id).filter(
            CampaignAction.action_type.in_([ActionType.PAUSE, ActionType.ACTIVATE]), CampaignAction.entity_type == "campaign",
            CampaignAction.created_at >= datetime.combine(date_start, time.min, SP_ZONE),
            CampaignAction.created_at < datetime.combine(date_end + timedelta(days=1), time.min, SP_ZONE),
        ).all()
    }
    accounts = db.query(FacebookAccount).order_by(FacebookAccount.id).all()
    limiter = asyncio.Semaphore(3)

    async def read(account: FacebookAccount):
        if not account.token_valid:
            return [], {}, "Reconecte o perfil em Facebook Ads."
        async with limiter:
            service = MetaAdsService(account.access_token, account.account_id)
            try:
                campaigns = await service.get_campaigns(start, end)
                visible = {
                    campaign.id for campaign in campaigns
                    if _active_in_period(campaign, date_start, date_end, today, changed_here)
                }
                # Pausas feitas direto na Meta, sem veiculação no período, só aparecem no registro dela.
                if (date_end - date_start).days < MAX_ACTIVITY_LOG_DAYS and any(
                    campaign.id not in visible and _occurred_on(campaign.updated_time, date_start, max(today, date_start))
                    for campaign in campaigns
                ):
                    visible.update(await _status_changes(service, account.business_id, date_start, date_end))
                metadata = {
                    campaign.id: {
                        "account_id": account.id, "account_label": account.label,
                        "in_focus": campaign.id in visible,
                    }
                    for campaign in campaigns
                }
                return campaigns, metadata, None
            except MetaAuthError:
                return [], {}, "Reconecte o perfil em Facebook Ads."
            except httpx.HTTPStatusError as exc:
                if service.client._is_rate_limited(exc.response):
                    return [], {}, "A Meta limitou temporariamente as consultas desta conta."
                logger.warning("Falha da Meta ao listar campanhas da conta %s (HTTP %s)", account.id, exc.response.status_code)
                return [], {}, "A Meta não retornou as campanhas desta conta."
            except httpx.RequestError:
                return [], {}, "A Meta está temporariamente indisponível para esta conta."
            finally:
                await service.close()

    reports = await asyncio.gather(*(read(account) for account in accounts))
    catalog = {}
    metadata = {}
    errors = {}
    for account, (campaigns, details, error) in zip(accounts, reports):
        if error:
            errors[account.id] = error
        for campaign in campaigns:
            catalog.setdefault(campaign.id, campaign)
            metadata.setdefault(campaign.id, details[campaign.id])

    transactions = _get_fb_transactions(db, start, end)
    costs = CampaignProfit(db, transactions, {key: value["account_id"] for key, value in metadata.items()})
    rows = merge_campaigns(list(catalog.values()), [], [], transactions, costs)
    if rows:
        try:
            stats = await asyncio.wait_for(fetch_vturb_stats_by_campaign(
                db, start, end, list(catalog), [campaign.name for campaign in catalog.values()],
            ), timeout=3)
        except Exception as exc:
            logger.warning("Falha na consulta do VTurb (%s)", type(exc).__name__)
            stats = {}
        _apply_vturb_stats(rows, stats)
    for row in rows:
        row.update(metadata[row["id"]])
        # Venda que entrou no período conta no resultado, mesmo com a campanha já pausada.
        row["in_focus"] = row["in_focus"] or row["sales"] > 0

    return {"campaigns": rows, "unidentified": _build_unidentified(db, start, end), "account_errors": errors}
