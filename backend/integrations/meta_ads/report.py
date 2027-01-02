import asyncio
import json

from integrations.meta_ads.client import MetaAdsClient
from integrations.meta_ads.cache import build_cache_key, get_cached, set_cached


async def _fetch_catalog(client: MetaAdsClient, node: str, edge: str, fields: str) -> list[dict]:
    key = build_cache_key(client.account_id, f"{node}/{edge}-catalog", "", "", fields)
    if (cached := get_cached(key)) is not None:
        return cached
    result = await client._get_all_pages(
        f"{node}/{edge}", {"fields": fields, "limit": "100"}, require_complete=True,
    )
    set_cached(key, result)
    return result


def cached_catalog(client: MetaAdsClient, node: str, edge: str, fields: str) -> list[dict] | None:
    return get_cached(build_cache_key(client.account_id, f"{node}/{edge}-catalog", "", "", fields))


async def fetch_catalog_with_insights(
    client: MetaAdsClient, edge: str, level: str, fields: str, date_start: str, date_end: str,
    campaign_id: str | None = None,
) -> tuple[list[dict], dict[str, dict]]:
    node = campaign_id or client.account_id
    catalog, insights = await asyncio.gather(
        _fetch_catalog(client, node, edge, fields),
        client._get_all_pages(f"{node}/insights", {
            "level": level,
            "time_range": json.dumps({"since": date_start, "until": date_end}),
            "fields": f"{level}_id,spend,impressions,inline_link_clicks,actions",
            "limit": "100",
        }, require_complete=True),
        return_exceptions=True,
    )
    for result in (catalog, insights):
        if isinstance(result, BaseException):
            raise result
    return catalog, {row[f"{level}_id"]: row for row in insights}
