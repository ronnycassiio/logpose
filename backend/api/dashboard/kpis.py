"""
Cálculo dos KPIs do dashboard com dados de transações + Meta Ads.
"""
from decimal import Decimal
from typing import Optional

from sqlalchemy import func

from database.models.transaction import Transaction, TransactionStatus
from integrations.meta_ads.schemas import AccountInsightsSummary


def calc_kpis(base, meta_summary: Optional[AccountInsightsSummary], db=None) -> dict:
    """
    Calcula KPIs combinando transações do DB com métricas da Meta Ads.
    
    Transações: revenue, sales, chargebacks, refunds, ticket médio
    Meta Ads: spend, clicks, impressions → profit, ROAS, CPA, conversion_rate
    """
    rows = base.with_entities(
        Transaction.status, func.count(Transaction.id), func.sum(Transaction.amount)
    ).group_by(Transaction.status).all()
    totals = {status: (count, float(amount or 0)) for status, count, amount in rows}
    total_sales, total_revenue = totals.get(TransactionStatus.APPROVED, (0, 0))
    refunded_count, _ = totals.get(TransactionStatus.REFUNDED, (0, 0))
    chargeback_count, chargeback_amount = totals.get(TransactionStatus.CHARGEBACK, (0, 0))
    paid_count = total_sales + refunded_count + chargeback_count
    refund_rate = round(refunded_count / paid_count * 100, 2) if paid_count else 0
    avg_ticket = total_revenue / total_sales if total_sales > 0 else 0
    chargeback_rate = (
        (chargeback_count / total_sales * 100) if total_sales > 0 else 0
    )

    # Dados da Meta Ads
    total_spend = meta_summary.spend if meta_summary else 0
    total_clicks = meta_summary.clicks if meta_summary else 0

    # Métricas calculadas
    profit = total_revenue - total_spend
    if db is not None:
        # Com a sessão, o lucro desconta taxas, custo de produto e imposto cadastrados em Taxas.
        from api.dashboard.financial_rules import meta_tax_for_account, net_revenue_by, read_rules

        approved = base.filter(Transaction.status == TransactionStatus.APPROVED)
        net = sum(net_revenue_by(approved, Transaction.status, read_rules(db, "fee")).values(), Decimal(0))
        spend = Decimal(str(total_spend))
        profit = float(net - spend - meta_tax_for_account(read_rules(db, "tax"), None, {"BRL": spend}))
    roas = round(total_revenue / total_spend, 2) if total_spend > 0 else 0
    cpa = round(total_spend / total_sales, 2) if total_sales > 0 else 0
    profit_margin = round((profit / total_revenue) * 100, 2) if total_revenue > 0 else 0
    conversion_rate = (
        round((total_sales / total_clicks) * 100, 2) if total_clicks > 0 else 0
    )

    return {
        "total_revenue": total_revenue,
        "total_spend": total_spend,
        "profit": profit,
        "total_sales": total_sales,
        "average_ticket": round(avg_ticket, 2),
        "cpa": cpa,
        "roas": roas,
        "profit_margin": round(profit_margin, 2),
        "conversion_rate": conversion_rate,
        "total_clicks": total_clicks,
        "chargeback_amount": chargeback_amount,
        "chargeback_rate": round(chargeback_rate, 2),
        "refunded_count": refunded_count,
        "refund_rate": refund_rate,
        "chargeback_count": chargeback_count,
    }
