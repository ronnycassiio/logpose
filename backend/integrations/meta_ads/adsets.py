from integrations.meta_ads.client import MetaAdsClient
from integrations.meta_ads.report import cached_catalog, fetch_catalog_with_insights
from integrations.meta_ads.schemas import AdSetInsights
from integrations.meta_ads.helpers import (
    extract_action_value, safe_float, safe_int, calc_connect_rate,
)

# Campos de estrutura do adset
STRUCTURE_FIELDS = "id,name,status,campaign_id,daily_budget,lifetime_budget"

async def fetch_adsets(
    client: MetaAdsClient,
    date_start: str,
    date_end: str,
    campaign_id: str | None = None,
) -> list[AdSetInsights]:
    adsets_raw, insights = await fetch_catalog_with_insights(
        client, "adsets", "adset", STRUCTURE_FIELDS, date_start, date_end, campaign_id,
    )
    return _parse_adsets(adsets_raw, insights)


def cached_campaign_adsets(client: MetaAdsClient, campaign_id: str) -> list[AdSetInsights] | None:
    catalog = cached_catalog(client, campaign_id, "adsets", STRUCTURE_FIELDS)
    if catalog is None:
        account_catalog = cached_catalog(client, client.account_id, "adsets", STRUCTURE_FIELDS)
        if account_catalog is None:
            return None
        catalog = [row for row in account_catalog if row.get("campaign_id") == campaign_id]
    return _parse_adsets(catalog, {})


def _parse_adsets(adsets_raw: list[dict], insights: dict[str, dict]) -> list[AdSetInsights]:
    results: list[AdSetInsights] = []
    for adset in adsets_raw:
        insight = insights.get(adset.get("id"), {})
        actions = insight.get("actions", [])

        lpv = safe_int(extract_action_value(actions, "landing_page_view"))
        initiate = safe_int(extract_action_value(actions, "omni_initiated_checkout"))
        clicks = safe_int(insight.get("inline_link_clicks", 0))
        impressions = safe_int(insight.get("impressions"))
        ctr = clicks / impressions * 100 if impressions else 0.0
        spend = safe_float(insight.get("spend"))
        cpc = spend / clicks if clicks else 0.0

        daily = safe_float(adset.get("daily_budget"))
        lifetime = safe_float(adset.get("lifetime_budget"))
        budget = (daily or lifetime) / 100

        results.append(AdSetInsights(
            id=adset.get("id", ""),
            campaign_id=adset.get("campaign_id", ""),
            name=adset.get("name", ""),
            status=_normalize_status(adset.get("status", "")),
            budget=budget,
            budget_period="daily" if daily else "lifetime" if lifetime else None,
            spend=spend,
            clicks=clicks,
            impressions=impressions,
            cpc=cpc,
            ctr=ctr,
            cpa=0.0,
            landing_page_views=lpv,
            initiate_checkout=initiate,
            connect_rate=calc_connect_rate(lpv, clicks),
        ))

    return results


def _normalize_status(raw_status: str) -> str:
    mapping = {
        "ACTIVE": "active",
        "PAUSED": "paused",
        "DELETED": "completed",
        "ARCHIVED": "completed",
    }
    return mapping.get(raw_status, "paused")
