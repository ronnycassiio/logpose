import asyncio
import json

from integrations.meta_ads.client import MetaAdsClient


async def fetch_catalog_with_insights(
    client: MetaAdsClient, edge: str, level: str, fields: str, date_start: str, date_end: str,
) -> tuple[list[dict], dict[str, dict]]:
    catalog, insights = await asyncio.gather(
        client._get_all_pages(
            f"{client.account_id}/{edge}", {"fields": fields, "limit": "100"}, require_complete=True,
        ),
        client._get_all_pages(f"{client.account_id}/insights", {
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
