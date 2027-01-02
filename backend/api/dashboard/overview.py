from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from api.auth.deps import get_current_user
from api.dashboard.aggregations import (
    _checkout_counts, _daily_revenue, _hourly_sales, _payment_approval, _platform_dist,
    _sales_by_payment, _sales_by_product, _sales_by_source, traffic_source,
)
from api.dashboard.kpis import calc_kpis
from api.dashboard.financial_rules import meta_tax_for_account, net_revenue_by, product_cost_for_order, read_rules, sale_deductions
from api.dashboard.meta_data import fetch_dashboard_meta
from api.dashboard.periods import dashboard_period, datetime_bounds
from api.dashboard.top_campaigns import build_top_campaigns
from api.products.alias_helper import get_product_names_for_filter, get_upsell_name_for_filter
from database.core.connection import get_db
from database.core.timezone import now_sp
from database.models.transaction import PaymentPlatform, Transaction, TransactionStatus

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def _selected_accounts(value: str | None) -> list[int] | None:
    if value is None:
        return None
    if value == "none":
        return []
    parts = value.split(",")
    if any(not p.isascii() or not p.isdecimal() or len(p) > 10 or not 0 < int(p) <= 2147483647 for p in parts):
        raise HTTPException(422, "Seleção de contas de anúncios inválida.")
    return sorted({int(part) for part in parts})


def _apply_filters(query, db, start, end, platform, product_id, account_slug, upsell_id):
    if start is not None:
        first, last = datetime_bounds(start, end)
        query = query.filter(Transaction.created_at >= first, Transaction.created_at <= last)
    if platform and platform != "all":
        try:
            query = query.filter(Transaction.platform == PaymentPlatform(platform))
        except ValueError:
            pass
    if upsell_id:
        upsell_name = get_upsell_name_for_filter(db, upsell_id)
        if upsell_name:
            query = query.filter(Transaction.product_name.ilike(f"%{upsell_name}%"))
    elif product_id:
        names = get_product_names_for_filter(db, product_id)
        if names:
            query = query.filter(Transaction.product_name.in_(names))
    if account_slug and account_slug != "all":
        query = query.filter(Transaction.webhook_slug == account_slug)
    return query


def _filter_campaigns(base, campaign_ids):
    # The trailing ID is stable when a campaign is renamed and unique across accounts.
    attributed_id = func.btrim(func.regexp_replace(Transaction.utm_campaign, r"^.*[|]", ""))
    return base.filter(attributed_id.in_(campaign_ids), traffic_source().not_in(("Bio", "Orgânico")))


@router.get("/summary-context")
def dashboard_summary_context(db: Session = Depends(get_db), _=Depends(get_current_user)):
    source = traffic_source()
    approved_amount = case((Transaction.status == TransactionStatus.APPROVED, func.coalesce(Transaction.gross_amount, Transaction.amount)), else_=0)
    rows = db.query(source, func.sum(approved_amount)).group_by(source).all()
    return {
        "lifetime_revenue": sum(float(amount or 0) for _, amount in rows),
        "traffic_sources": sorted(label for label, _ in rows),
    }


@router.get("/overview")
async def dashboard_overview(
    preset: str = Query("today"),
    start_date: date | None = None,
    end_date: date | None = None,
    platform: str | None = None,
    product_id: int | None = None,
    upsell_id: int | None = None,
    account_slug: str | None = None,
    source: str | None = Query(None, max_length=1024),
    meta_accounts: str | None = Query(None, max_length=2000),
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    start, end = dashboard_period(preset, start_date, end_date, now_sp().date())
    selected = _selected_accounts(meta_accounts)
    has_meta_source = source is None or source == "Meta Ads"
    tax_rules, fee_rules = read_rules(db, "tax"), read_rules(db, "fee")
    summary, campaigns, spend_by_day, inactive = (None, [], {}, False)
    if has_meta_source or selected:
        summary, campaigns, spend_by_day, inactive = await fetch_dashboard_meta(db, start, end, selected, tax_rules if has_meta_source else ())

    base = _apply_filters(db.query(Transaction), db, start, end, platform, product_id, account_slug, upsell_id)
    if source is not None:
        base = base.filter(traffic_source() == source)
    attributed = _filter_campaigns(base, [campaign.id for campaign in campaigns])
    if selected is not None:
        base = attributed
    funnel = None
    if has_meta_source and summary is not None:
        orders = _checkout_counts(attributed)
        funnel = {
            "link_clicks": summary.clicks,
            "landing_page_views": summary.landing_page_views,
            "checkout_starts": summary.initiate_checkout,
            "add_to_cart": summary.add_to_cart,
            **orders,
        }

    approved = base.filter(Transaction.status == TransactionStatus.APPROVED)
    unit_cost = product_cost_for_order()
    product_total, missing_cost = approved.with_entities(
        func.sum(unit_cost), func.count(Transaction.id) - func.count(unit_cost),
    ).one()
    costs = sale_deductions(approved, fee_rules)
    net_by_day = {str(day): value for day, value in net_revenue_by(approved, func.date(Transaction.created_at), fee_rules).items()}
    campaign_accounts = summary.campaign_accounts if summary else {}

    def campaign_tax(campaign):
        return meta_tax_for_account(tax_rules, campaign_accounts.get(campaign.id), {"BRL": Decimal(str(campaign.spend))})
    return {
        "kpis": calc_kpis(base, summary if has_meta_source else None),
        "payment_approval": _payment_approval(base),
        "conversion_funnel": funnel,
        "sales_by_source": _sales_by_source(base),
        "sales_by_product": _sales_by_product(base),
        "sales_by_payment": _sales_by_payment(base),
        "costs": {**costs, "product_cost": float(product_total or 0),
                  "orders_without_product_cost": missing_cost,
                  "meta_tax": summary.meta_tax if has_meta_source and summary else 0},
        "daily_revenue": _daily_revenue(base, spend_by_day if has_meta_source else {}, net_by_day,
                                        summary.meta_tax_by_day if has_meta_source and summary else {}),
        "platform_distribution": _platform_dist(base, db),
        "top_campaigns": build_top_campaigns(
            base, campaigns, net_by_campaign=net_revenue_by(approved, Transaction.utm_campaign, fee_rules), tax_of=campaign_tax) if has_meta_source else [],
        "hourly_sales": _hourly_sales(base, db),
        "meta_error": "token_invalid" if inactive else None,
    }
