from integrations.meta_ads.client import MetaAdsClient
from integrations.meta_ads.report import fetch_catalog_with_insights
from integrations.meta_ads.schemas import CampaignInsights
from integrations.meta_ads.helpers import (
    extract_action_value, safe_float, safe_int, calc_connect_rate,
)

# Campos de estrutura da campanha
STRUCTURE_FIELDS = "id,name,status,created_time,updated_time,daily_budget,lifetime_budget,objective,bid_strategy"

async def fetch_campaigns(
    client: MetaAdsClient,
    date_start: str,
    date_end: str,
) -> list[CampaignInsights]:
    campaigns_raw, insights = await fetch_catalog_with_insights(
        client, "campaigns", "campaign", STRUCTURE_FIELDS, date_start, date_end,
    )

    results: list[CampaignInsights] = []
    for camp in campaigns_raw:
        insight = insights.get(camp.get("id"), {})
        actions = insight.get("actions", [])

        lpv = safe_int(extract_action_value(actions, "landing_page_view"))
        initiate = safe_int(extract_action_value(actions, "omni_initiated_checkout"))
        clicks = safe_int(insight.get("inline_link_clicks", 0))
        spend = safe_float(insight.get("spend", 0))
        impressions = safe_int(insight.get("impressions"))
        ctr = clicks / impressions * 100 if impressions else 0.0
        cpc = spend / clicks if clicks else 0.0

        daily = safe_float(camp.get("daily_budget"))
        lifetime = safe_float(camp.get("lifetime_budget"))
        budget = (daily or lifetime) / 100

        results.append(CampaignInsights(
            id=camp.get("id", ""),
            name=camp.get("name", ""),
            status=_normalize_status(camp.get("status", "")),
            created_time=camp.get("created_time"),
            updated_time=camp.get("updated_time"),
            objective=_normalize_objective(camp.get("objective", "")),
            bid_strategy=_normalize_bid_strategy(camp.get("bid_strategy", "")),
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
    """Normaliza o status da Meta para o formato do frontend."""
    mapping = {
        "ACTIVE": "active",
        "PAUSED": "paused",
        "DELETED": "completed",
        "ARCHIVED": "completed",
    }
    return mapping.get(raw_status, "paused")


def _normalize_objective(raw_objective: str) -> str:
    """Normaliza o objetivo da Meta para label amigável."""
    mapping = {
        "OUTCOME_SALES": "sales",
        "OUTCOME_TRAFFIC": "traffic",
        "OUTCOME_ENGAGEMENT": "engagement",
        "OUTCOME_LEADS": "leads",
        "OUTCOME_AWARENESS": "awareness",
        "OUTCOME_APP_PROMOTION": "app_promotion",
        "CONVERSIONS": "sales",
        "LINK_CLICKS": "traffic",
        "POST_ENGAGEMENT": "engagement",
        "LEAD_GENERATION": "leads",
        "BRAND_AWARENESS": "awareness",
        "REACH": "awareness",
        "VIDEO_VIEWS": "engagement",
        "MESSAGES": "engagement",
        "APP_INSTALLS": "app_promotion",
        "PRODUCT_CATALOG_SALES": "sales",
        "STORE_VISITS": "traffic",
    }
    return mapping.get(raw_objective, raw_objective.lower() if raw_objective else "other")


def _normalize_bid_strategy(raw_strategy: str) -> str:
    """Normaliza a estratégia de lance da Meta para label amigável."""
    mapping = {
        "LOWEST_COST_WITHOUT_CAP": "volume",
        "LOWEST_COST_WITH_BID_CAP": "bid_cap",
        "COST_CAP": "cost_cap",
        "LOWEST_COST_WITH_MIN_ROAS": "roas",
    }
    return mapping.get(raw_strategy, raw_strategy.lower() if raw_strategy else "volume")
