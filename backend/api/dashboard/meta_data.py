"""Read dashboard spending and campaign ownership from connected Meta accounts."""
import asyncio
import json
import logging
from collections import defaultdict
from decimal import Decimal
from datetime import date

from fastapi import HTTPException
from sqlalchemy.orm import Session

from database.models.facebook_account import FacebookAccount
from api.dashboard.financial_rules import meta_tax_for_account
from integrations.meta_ads.cache import build_cache_key, get_cached, set_cached
from integrations.meta_ads.client import MetaAdsClient, MetaAuthError
from integrations.meta_ads.helpers import extract_action_value, safe_float, safe_int
from integrations.meta_ads.schemas import AccountInsightsSummary, CampaignInsights

logger = logging.getLogger(__name__)


async def _account_report(access_token, account_id, start, end, include_catalog):
    cache_key = build_cache_key(account_id, "dashboard-report-cart", str(start), str(end), str(include_catalog))
    cached = get_cached(cache_key)
    if cached is not None:
        return cached
    period = {"time_range": json.dumps({"since": start.isoformat(), "until": end.isoformat()})} if start else {
        "date_preset": "maximum"
    }
    client = MetaAdsClient(access_token, account_id)
    try:
        daily = await client._get_all_pages(f"{client.account_id}/insights", {
            **period, "level": "account", "time_increment": "1", "limit": "200",
            "fields": "date_start,spend,inline_link_clicks,impressions,account_currency,actions",
        }, require_complete=True)
        if any(safe_float(row.get("spend")) and row.get("account_currency") != "BRL" for row in daily):
            raise HTTPException(422, "O dashboard em reais requer contas com gastos em BRL.")
        campaign_rows = await client._get_all_pages(f"{client.account_id}/insights", {
            **period, "level": "campaign", "limit": "200", "fields": "campaign_id,campaign_name,spend",
        }, require_complete=True)
        campaigns = {
            row["campaign_id"]: CampaignInsights(id=row["campaign_id"], name=row["campaign_name"],
                                                 status="", spend=safe_float(row.get("spend")))
            for row in campaign_rows
        }
        if include_catalog:
            catalog = await client._get_all_pages(f"{client.account_id}/campaigns", {
                "fields": "id,name", "limit": "200",
            }, require_complete=True)
            for row in catalog:
                if row["id"] not in campaigns:
                    campaigns[row["id"]] = CampaignInsights(id=row["id"], name=row["name"], status="")
        result = (daily, list(campaigns.values()))
        set_cached(cache_key, result, 300)
        return result
    finally:
        await client.close()


async def fetch_dashboard_meta(db: Session, start: date | None, end: date | None, account_ids: list[int] | None, tax_rules=()):
    query = db.query(FacebookAccount)
    if account_ids is not None:
        query = query.filter(FacebookAccount.id.in_(account_ids))
    accounts = query.order_by(FacebookAccount.id).all()
    if account_ids is not None and len(accounts) != len(set(account_ids)):
        raise HTTPException(422, "A seleção contém contas de anúncios que não estão mais cadastradas.")
    # Explicit selection must not silently omit a stale token.
    active = [account for account in accounts if account.token_valid]
    if (account_ids is not None and len(active) != len(accounts)) or (accounts and not active):
        raise HTTPException(422, "Atualize o acesso das contas de anúncios em Facebook Ads.")

    limiter = asyncio.Semaphore(3)

    async def read(account):
        try:
            async with limiter:
                return await _account_report(account.access_token, account.account_id, start, end,
                                             include_catalog=account_ids is not None)
        except MetaAuthError:
            raise HTTPException(422, "A Meta recusou o acesso. Confira os tokens em Facebook Ads.") from None
        except HTTPException:
            raise
        except Exception as exc:
            logger.warning("Falha na consulta de métricas do dashboard para a conta %s (%s)", account.id, type(exc).__name__)
            raise HTTPException(502, "Não foi possível consultar todos os dados da Meta. Atualize o dashboard para tentar novamente.") from None

    reports = await asyncio.gather(*(read(account) for account in active), return_exceptions=True)
    spend_by_day = defaultdict(Decimal)
    campaigns = {}
    clicks = impressions = page_views = checkout_starts = add_to_cart = 0
    meta_tax = Decimal(0)
    tax_by_day = defaultdict(Decimal)
    campaign_accounts = {}
    for account, report in zip(active, reports):
        if isinstance(report, BaseException):
            raise report
        daily, campaign_data = report
        spend_by_currency = defaultdict(Decimal)
        for row in daily:
            spend = Decimal(row.get("spend") or "0")
            spend_by_day[row["date_start"]] += spend
            if spend:
                spend_by_currency[row.get("account_currency")] += spend
                tax_by_day[row["date_start"]] += meta_tax_for_account(
                    tax_rules, account.id, {row.get("account_currency"): spend})
            clicks += safe_int(row.get("inline_link_clicks"))
            impressions += safe_int(row.get("impressions"))
            page_views += safe_int(extract_action_value(row.get("actions"), "landing_page_view"))
            checkout_starts += safe_int(extract_action_value(row.get("actions"), "omni_initiated_checkout"))
            actions = row.get("actions") or []
            cart_event = next((event for event in ("omni_add_to_cart", "offsite_conversion.fb_pixel_add_to_cart")
                               if any(action.get("action_type") == event for action in actions)), None)
            if cart_event:
                add_to_cart += safe_int(extract_action_value(actions, cart_event))
        campaigns.update({campaign.id: campaign for campaign in campaign_data})
        campaign_accounts.update({campaign.id: account.id for campaign in campaign_data})
        meta_tax += meta_tax_for_account(tax_rules, account.id, spend_by_currency)
    summary = AccountInsightsSummary(
        spend=float(sum(spend_by_day.values())), clicks=clicks, impressions=impressions,
        landing_page_views=page_views, initiate_checkout=checkout_starts, add_to_cart=add_to_cart, meta_tax=float(meta_tax),
        meta_tax_by_day={day: float(tax) for day, tax in tax_by_day.items()}, campaign_accounts=campaign_accounts,
    ) if active else None
    return summary, list(campaigns.values()), {day: float(spend) for day, spend in spend_by_day.items()}, len(accounts) - len(active)
