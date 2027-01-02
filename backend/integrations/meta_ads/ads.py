from integrations.meta_ads.client import MetaAdsClient
from integrations.meta_ads.report import fetch_catalog_with_insights
from integrations.meta_ads.schemas import AdInsights
from integrations.meta_ads.helpers import (
    extract_action_value, safe_float, safe_int, calc_connect_rate,
)

# Campos de estrutura do ad
STRUCTURE_FIELDS = "id,name,status,adset_id"

async def fetch_ads(
    client: MetaAdsClient,
    date_start: str,
    date_end: str,
    campaign_id: str | None = None,
) -> list[AdInsights]:
    ads_raw, insights = await fetch_catalog_with_insights(
        client, "ads", "ad", STRUCTURE_FIELDS, date_start, date_end, campaign_id,
    )

    results: list[AdInsights] = []
    for ad in ads_raw:
        insight = insights.get(ad.get("id"), {})
        actions = insight.get("actions", [])

        lpv = safe_int(extract_action_value(actions, "landing_page_view"))
        initiate = safe_int(extract_action_value(actions, "omni_initiated_checkout"))
        clicks = safe_int(insight.get("inline_link_clicks", 0))
        impressions = safe_int(insight.get("impressions"))
        ctr = clicks / impressions * 100 if impressions else 0.0
        spend = safe_float(insight.get("spend"))
        cpc = spend / clicks if clicks else 0.0

        results.append(AdInsights(
            id=ad.get("id", ""),
            ad_set_id=ad.get("adset_id", ""),
            name=ad.get("name", ""),
            status=_normalize_status(ad.get("status", "")),
            budget=0.0,  # Ads herdam budget do AdSet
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
