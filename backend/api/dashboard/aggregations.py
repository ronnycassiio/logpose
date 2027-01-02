"""
Agregações para o dashboard: revenue diário, plataformas, vendas por hora.
"""
from sqlalchemy import case, extract, func

from database.models.transaction import Transaction, TransactionStatus


def traffic_source():
    source = func.lower(func.trim(Transaction.utm_source))
    aliases = {"fb": "Meta Ads", "facebook": "Meta Ads", "instagram": "Meta Ads", "ig": "Meta Ads",
               "meta": "Meta Ads", "meta ads": "Meta Ads", "metaads": "Meta Ads", "meta_ads": "Meta Ads",
               "bio": "Bio", "organic": "Orgânico", "organico": "Orgânico", "orgânico": "Orgânico"}
    return case(
        (source == "bio", "Bio"),
        (func.lower(func.trim(Transaction.utm_medium)).in_(("organic", "organico", "orgânico")), "Orgânico"),
        else_=case(aliases, value=source, else_=func.coalesce(func.nullif(source, ""), "Sem UTM")),
    )


PAID_STATUSES = (TransactionStatus.APPROVED, TransactionStatus.REFUNDED, TransactionStatus.CHARGEBACK)


def _sales_by_source(base):
    source = traffic_source()
    rows = base.filter(Transaction.status == TransactionStatus.APPROVED).with_entities(
        source, func.count(Transaction.id), func.sum(Transaction.amount)
    ).group_by(source).all()
    return [
        {"name": label, "sales": count, "revenue": float(revenue or 0)}
        for label, count, revenue in sorted(rows, key=lambda row: (-row[1], row[0]))
    ]


def _payment_approval(base):
    paid = case((Transaction.status.in_(PAID_STATUSES), 1), else_=0)
    rows = base.filter(
        Transaction.payment_method.in_(("card", "pix", "boleto")),
        Transaction.status.in_((*PAID_STATUSES, TransactionStatus.PENDING)),
    ).with_entities(Transaction.payment_method, func.sum(paid), func.count(Transaction.id)).group_by(Transaction.payment_method).all()
    counts = {method: (approved, total) for method, approved, total in rows}
    return [
        {"method": method, "approved": counts.get(method, (0, 0))[0], "total": counts.get(method, (0, 0))[1]}
        for method in ("card", "pix", "boleto")
    ]


def _sales_by_product(base):
    name = func.coalesce(func.nullif(func.trim(Transaction.product_name), ""), "Produto não informado")
    rows = base.filter(Transaction.status == TransactionStatus.APPROVED).with_entities(
        name, func.count(Transaction.id), func.sum(Transaction.amount)
    ).group_by(name).order_by(func.count(Transaction.id).desc(), name).all()
    return [{"name": label, "sales": count, "revenue": float(revenue or 0)} for label, count, revenue in rows]


def _sales_by_payment(base):
    rows = base.filter(Transaction.status == TransactionStatus.APPROVED).with_entities(
        Transaction.payment_method, func.count(Transaction.id)
    ).group_by(Transaction.payment_method).all()
    totals = {"pix": 0, "card": 0, "boleto": 0, "other": 0, "unknown": 0}
    for method, count in rows:
        totals[method if method in totals else "unknown"] += count
    return [{"method": method, "sales": sales} for method, sales in totals.items()]


def _checkout_counts(base):
    """Count each recorded order once, including orders that have already progressed."""
    statuses = (
        TransactionStatus.PENDING, TransactionStatus.APPROVED,
        TransactionStatus.REFUNDED, TransactionStatus.CHARGEBACK,
    )
    rows = base.with_entities(Transaction.status, func.count(Transaction.id)).filter(
        Transaction.status.in_(statuses)
    ).group_by(Transaction.status).all()
    counts = dict(rows)
    return {
        "orders_started": sum(counts.values()),
        "orders_approved": counts.get(TransactionStatus.APPROVED, 0),
    }


def _daily_revenue(base, spend_by_day, net_by_day=None, tax_by_day=None):
    """Faturamento, gasto e lucro por dia. Com ``net_by_day``, o lucro desconta taxas, custo e imposto."""
    approved = base.filter(Transaction.status == TransactionStatus.APPROVED)
    rows = (
        approved.with_entities(
            func.date(Transaction.created_at).label("day"),
            func.sum(Transaction.amount).label("revenue"),
            func.count(Transaction.id).label("sales"),
        )
        .group_by(func.date(Transaction.created_at))
        .order_by(func.date(Transaction.created_at))
        .all()
    )

    sales_by_day = {str(row.day): row for row in rows}
    result = []
    for day in sorted(sales_by_day.keys() | spend_by_day.keys()):
        row = sales_by_day.get(day)
        revenue = float(row.revenue or 0) if row else 0
        spend = spend_by_day.get(day, 0)
        net = float(net_by_day.get(day, 0)) if net_by_day is not None else revenue
        tax = (tax_by_day or {}).get(day, 0)
        result.append({
            "date": day,
            "revenue": revenue,
            "spend": round(spend, 2),
            "profit": round(net - spend - tax, 2),
            "sales": int(row.sales or 0) if row else 0,
        })

    return result


def _platform_dist(base, db):
    """Distribuição de faturamento por plataforma."""
    approved = base.filter(Transaction.status == TransactionStatus.APPROVED)
    rows = (
        approved.with_entities(
            Transaction.platform,
            func.sum(Transaction.amount).label("value"),
            func.count(Transaction.id).label("sales"),
        )
        .group_by(Transaction.platform)
        .all()
    )
    colors = {"kiwify": "var(--color-chart-1)", "payt": "var(--color-chart-2)", "api": "var(--color-chart-3)",
              "yampi": "var(--color-chart-4)", "zedy": "var(--color-chart-5)"}
    labels = {"kiwify": "Kiwify", "payt": "PayT", "api": "API", "yampi": "Yampi", "zedy": "Zedy"}
    return [
        {
            "name": labels.get(r.platform.value, r.platform.value),
            "value": float(r.value or 0),
            "sales": int(r.sales or 0),
            "fill": colors.get(r.platform.value, "var(--color-chart-4)"),
        }
        for r in rows
    ]


def _hourly_sales(base, db):
    """Vendas por hora do dia."""
    approved = base.filter(Transaction.status == TransactionStatus.APPROVED)
    rows = (
        approved.with_entities(
            extract("hour", Transaction.created_at).label("hour"),
            func.count(Transaction.id).label("sales"),
            func.sum(Transaction.amount).label("revenue"),
        )
        .group_by(extract("hour", Transaction.created_at))
        .order_by(extract("hour", Transaction.created_at))
        .all()
    )
    hour_map = {int(r.hour): r for r in rows}
    result = []
    for h in range(0, 24, 2):
        entry = hour_map.get(h)
        s1 = int(entry.sales) if entry else 0
        r1 = float(entry.revenue) if entry else 0
        entry2 = hour_map.get(h + 1)
        s2 = int(entry2.sales) if entry2 else 0
        r2 = float(entry2.revenue) if entry2 else 0
        result.append({
            "hour": f"{h:02d}h",
            "sales": s1 + s2,
            "revenue": r1 + r2,
        })
    return result
