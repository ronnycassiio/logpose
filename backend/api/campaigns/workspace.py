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


def _occurred_on(value: str | None, day: date) -> bool:
    try:
        instant = datetime.fromisoformat(value) if value else None
        return bool(instant and instant.tzinfo and instant.astimezone(SP_ZONE).date() == day)
    except ValueError:
        return False


async def _status_changes(service: MetaAdsService, business_id: str | None, day: date) -> set[str]:
    client = service.client
    key = build_cache_key(client.account_id, "campaign-status-changes", day.isoformat(), "")
    if (cached := get_cached(key)) is not None:
        return cached

    start = datetime.combine(day, time.min, SP_ZONE)
    params = {
        "category": "CAMPAIGN",
        "since": int(start.timestamp()),
        "until": int(min(start + timedelta(days=1), datetime.now(SP_ZONE)).timestamp()),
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
        if event.get("object_id") and _occurred_on(event.get("event_time"), day)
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
    day_start = datetime.combine(today, time.min, SP_ZONE)
    paused_today = {
        row[0] for row in db.query(CampaignAction.entity_id).filter(
            CampaignAction.action_type == ActionType.PAUSE, CampaignAction.entity_type == "campaign",
            CampaignAction.created_at >= day_start,
            CampaignAction.created_at < day_start + timedelta(days=1),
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
                delivered_today = date_start == date_end == today
                visible = {
                    campaign.id for campaign in campaigns
                    if campaign.status == "active" or (campaign.status == "paused" and (
                        campaign.id in paused_today
                        or _occurred_on(campaign.created_time, today)
                        or (delivered_today and (campaign.spend or campaign.impressions or campaign.clicks))
                    ))
                }
                if any(campaign.status == "paused" and campaign.id not in visible
                       and _occurred_on(campaign.updated_time, today) for campaign in campaigns):
                    visible.update(await _status_changes(service, account.business_id, today))
                metadata = {
                    campaign.id: {
                        "account_id": account.id, "account_label": account.label,
                        "in_focus": campaign.status == "active" or (campaign.status == "paused" and campaign.id in visible),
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

    rows = merge_campaigns(list(catalog.values()), [], [], _get_fb_transactions(db, start, end))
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

    return {"campaigns": rows, "unidentified": _build_unidentified(db, start, end), "account_errors": errors}
