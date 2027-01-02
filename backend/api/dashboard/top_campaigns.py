"""
Top campanhas do dashboard: cruza Meta Ads com transações.
Reutiliza a lógica de merge de campanhas.
"""
from collections import defaultdict
from sqlalchemy import func

from database.models.transaction import Transaction, TransactionStatus
from integrations.meta_ads.schemas import CampaignInsights
from api.campaigns.helpers import parse_utm_campaign, safe_division


def build_top_campaigns(
    base,
    meta_campaigns: list[CampaignInsights],
    limit: int = 3,
    net_by_campaign: dict | None = None,
    tax_of=lambda campaign: 0,
) -> list[dict]:
    """
    Monta top campanhas cruzando Meta Ads com transações.
    Se não houver Meta Ads, faz fallback para transações puras.
    """
    if not meta_campaigns:
        return _top_campaigns_from_db(base, limit, net_by_campaign)

    return _top_campaigns_merged(base, meta_campaigns, limit, net_by_campaign, tax_of)


def _top_campaigns_merged(
    base,
    meta_campaigns: list[CampaignInsights],
    limit: int,
    net_by_campaign: dict | None,
    tax_of,
) -> list[dict]:
    """Cruza campanhas da Meta com transações por utm_campaign."""
    approved = base.filter(Transaction.status == TransactionStatus.APPROVED).with_entities(
        Transaction.utm_campaign, func.sum(Transaction.amount), func.count(Transaction.id)
    ).group_by(Transaction.utm_campaign).all()

    by_id: dict[str, list] = defaultdict(list)
    by_name: dict[str, list] = defaultdict(list)

    for campaign, amount, count in approved:
        name, campaign_id = parse_utm_campaign(campaign)
        net = float(amount or 0) if net_by_campaign is None else float(net_by_campaign.get(campaign, 0))
        if campaign_id or (name and name.isdecimal()):
            by_id[campaign_id or name].append((amount, count, net))
        elif name:
            by_name[name.lower()].append((amount, count, net))

    results = []
    for camp in meta_campaigns:
        # Match por ID primeiro, depois por nome
        txs = by_id.get(camp.id, [])
        if not txs:
            txs = by_name.get(camp.name.lower(), [])

        revenue = sum(float(amount or 0) for amount, _, _ in txs)
        sales = sum(count for _, count, _ in txs)
        profit = sum(net for _, _, net in txs) - camp.spend - float(tax_of(camp))
        roas = safe_division(revenue, camp.spend)
        cpa = safe_division(camp.spend, sales) if sales > 0 else 0

        results.append({
            "name": camp.name,
            "spend": camp.spend,
            "revenue": revenue,
            "sales": sales,
            "profit": profit,
            "roas": roas,
            "cpa": cpa,
        })

    # Ordenar por revenue desc e limitar
    results.sort(key=lambda x: x["revenue"], reverse=True)
    return results[:limit]


def _top_campaigns_from_db(base, limit: int, net_by_campaign: dict | None = None) -> list[dict]:
    """Fallback: top campanhas apenas por transações (sem Meta Ads)."""
    approved = base.filter(
        Transaction.status == TransactionStatus.APPROVED,
        Transaction.utm_campaign.isnot(None),
        Transaction.utm_campaign != "",
    )
    rows = (
        approved.with_entities(
            Transaction.utm_campaign,
            func.sum(Transaction.amount).label("revenue"),
            func.count(Transaction.id).label("sales"),
        )
        .group_by(Transaction.utm_campaign)
        .order_by(func.sum(Transaction.amount).desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "name": r.utm_campaign,
            "spend": 0,
            "revenue": float(r.revenue or 0),
            "sales": int(r.sales or 0),
            "profit": float(r.revenue or 0) if net_by_campaign is None else float(net_by_campaign.get(r.utm_campaign, 0)),
            "roas": 0,
            "cpa": 0,
        }
        for r in rows
    ]
