"""Financial settings and scoped deductions for the GPTracking dashboard."""
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import JSON, Column, DateTime, Integer, Numeric, String, delete, exists, func, select, union_all
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from api.auth.deps import require_role
from database.core.connection import Base, get_db
from database.core.timezone import now_sp
from database.models.admin import UserRole
from database.models.facebook_account import FacebookAccount
from database.models.transaction import PaymentPlatform, Transaction, TransactionStatus
from database.models.transaction_item import TransactionItem

router = APIRouter(prefix="/financial-settings", tags=["dashboard"])
can_edit = require_role(UserRole.owner, UserRole.admin)
CENT = Decimal("0.01")


class FinancialRule(Base):
    __tablename__ = "dashboard_financial_rules"
    id = Column(Integer, primary_key=True)
    kind = Column(String(10), nullable=False)
    data = Column(JSON, nullable=False)


class ProductCostProfile(Base):
    __tablename__ = "dashboard_product_cost_profiles"
    source_name = Column(String(255), primary_key=True)
    display_name = Column(String(255), nullable=False)
    recurrence = Column(String(12), nullable=False)


class ProductCostVersion(Base):
    __tablename__ = "dashboard_product_cost_versions"
    source_name = Column(String(255), primary_key=True)
    effective_at = Column(DateTime, primary_key=True)
    amount = Column(Numeric(12, 2), nullable=False)


class TaxInput(BaseModel):
    scope: Literal["all", "currency", "accounts"]
    currency: Literal["BRL"] | None = None
    account_ids: list[int] = Field(default_factory=list, max_length=200)
    rate: Decimal = Field(gt=0, lt=100, max_digits=7, decimal_places=4)
    # invoice: alíquota sobre o total cobrado pela Meta (por dentro); spend: direto sobre o gasto
    base: Literal["invoice", "spend"] = "invoice"

    @model_validator(mode="after")
    def validate_scope(self):
        if self.scope == "currency" and self.currency != "BRL":
            raise ValueError("Selecione BRL.")
        if self.scope == "accounts" and not self.account_ids:
            raise ValueError("Selecione pelo menos uma conta de anúncios.")
        self.account_ids = sorted(set(self.account_ids)) if self.scope == "accounts" else []
        self.currency = self.currency if self.scope == "currency" else None
        return self


class FeeInput(BaseModel):
    name: str = Field(min_length=1, max_length=120, pattern=r"\S")
    basis: Literal["gross", "commission"]
    method: Literal["all", "card", "pix", "boleto"]
    type: Literal["percentage", "fixed"]
    value: Decimal = Field(gt=0, max_digits=12, decimal_places=4)
    included_in_commission: bool = False

    @model_validator(mode="after")
    def validate_value(self):
        if self.type == "percentage" and self.value > 100:
            raise ValueError("A porcentagem deve estar entre 0 e 100.")
        if self.type == "fixed" and self.value != self.value.quantize(CENT):
            raise ValueError("Use até duas casas decimais para um valor fixo.")
        return self


class ProductInput(BaseModel):
    source_name: str = Field(min_length=1, max_length=255)
    display_name: str = Field(min_length=1, max_length=255, pattern=r"\S")
    recurrence: Literal["none", "monthly", "yearly"]
    amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    apply: Literal["next", "all"]


def source_product_name():
    return func.nullif(func.trim(Transaction.product_name), "")


def read_rules(db, kind):
    return db.query(FinancialRule).filter_by(kind=kind).order_by(FinancialRule.id).all()


def _product_versions(name):
    return ProductCostVersion.source_name == name


@router.get("")
def financial_settings(db: Session = Depends(get_db), _=Depends(can_edit)):
    name = source_product_name()
    has_items = exists().where(TransactionItem.transaction_id == Transaction.id)
    sold = union_all(
        select(name.label("name"), Transaction.id.label("order_id")).where(
            name.is_not(None), Transaction.status == TransactionStatus.APPROVED, ~has_items),
        select(TransactionItem.name, TransactionItem.transaction_id).join(
            Transaction, Transaction.id == TransactionItem.transaction_id,
        ).where(Transaction.status == TransactionStatus.APPROVED),
    ).subquery()
    approved = db.query(sold.c.name, func.count(sold.c.order_id.distinct()).label("sales")).group_by(sold.c.name).subquery()
    latest = db.query(ProductCostVersion.amount).filter(
        _product_versions(approved.c.name)
    ).order_by(ProductCostVersion.effective_at.desc()).limit(1).correlate(approved).scalar_subquery()
    products = db.query(approved.c.name, approved.c.sales, ProductCostProfile, latest).outerjoin(
        ProductCostProfile, ProductCostProfile.source_name == approved.c.name
    ).order_by(approved.c.name).all()
    accounts = db.query(FacebookAccount.id, FacebookAccount.label).order_by(FacebookAccount.id).all()
    return {
        "taxes": [{"id": r.id, **r.data, "base": tax_base(r.data)} for r in read_rules(db, "tax")],
        "fees": [{"id": r.id, **r.data} for r in read_rules(db, "fee")],
        "accounts": [{"id": a.id, "label": a.label} for a in accounts],
        "products": [
            {"source_name": name, "display_name": profile.display_name if profile else name,
             "recurrence": profile.recurrence if profile else "none", "amount": float(amount or 0), "sales": sales}
            for name, sales, profile, amount in products
        ],
    }


def _save_rule(db, kind, body, rule_id):
    values = body.model_dump(mode="json")
    if kind == "tax" and body.account_ids:
        count = db.query(FacebookAccount).filter(FacebookAccount.id.in_(body.account_ids)).count()
        if count != len(body.account_ids):
            raise HTTPException(422, "Uma conta selecionada não está cadastrada.")
    if rule_id is None:
        rule = FinancialRule(kind=kind, data=values)
        db.add(rule)
    else:
        rule = db.query(FinancialRule).filter_by(id=rule_id, kind=kind).with_for_update().first()
        if rule is None:
            raise HTTPException(404, "Regra não encontrada.")
        rule.data = values
    db.commit()
    return {"id": rule.id, **rule.data}


@router.post("/taxes", status_code=201)
def create_tax(body: TaxInput, db: Session = Depends(get_db), _=Depends(can_edit)):
    return _save_rule(db, "tax", body, None)


@router.put("/taxes/{rule_id}")
def update_tax(rule_id: int, body: TaxInput, db: Session = Depends(get_db), _=Depends(can_edit)):
    return _save_rule(db, "tax", body, rule_id)


@router.post("/fees", status_code=201)
def create_fee(body: FeeInput, db: Session = Depends(get_db), _=Depends(can_edit)):
    return _save_rule(db, "fee", body, None)


@router.put("/fees/{rule_id}")
def update_fee(rule_id: int, body: FeeInput, db: Session = Depends(get_db), _=Depends(can_edit)):
    return _save_rule(db, "fee", body, rule_id)


@router.delete("/{group}/{rule_id}", status_code=204)
def delete_rule(group: Literal["taxes", "fees"], rule_id: int, db: Session = Depends(get_db), _=Depends(can_edit)):
    kind = "tax" if group == "taxes" else "fee"
    removed = db.execute(delete(FinancialRule).where(FinancialRule.id == rule_id, FinancialRule.kind == kind))
    if not removed.rowcount:
        raise HTTPException(404, "Regra não encontrada.")
    db.commit()


@router.put("/products", status_code=204)
def save_product(body: ProductInput, db: Session = Depends(get_db), _=Depends(can_edit)):
    if not db.query(Transaction.id).filter(source_product_name() == body.source_name).first() and not db.query(
        TransactionItem.id).filter(TransactionItem.name == body.source_name).first():
        raise HTTPException(404, "Produto não encontrado nos pedidos.")
    fields = {"display_name": body.display_name.strip(), "recurrence": body.recurrence}
    statement = insert(ProductCostProfile).values(source_name=body.source_name, **fields)
    # The upsert locks this product before its history can change.
    db.execute(statement.on_conflict_do_update(index_elements=[ProductCostProfile.source_name], set_=fields))
    effective_at = now_sp()
    if body.apply == "all":
        db.execute(delete(ProductCostVersion).where(_product_versions(body.source_name)))
        effective_at = datetime(1900, 1, 1)
    db.add(ProductCostVersion(source_name=body.source_name, effective_at=effective_at, amount=body.amount))
    db.commit()


def product_cost_for_order():
    """Custo do pedido: cada produto multiplicado pela quantidade; sem itens informados, uma unidade."""
    def cost_of(name, *outer):
        return select(ProductCostVersion.amount).where(
            _product_versions(name), ProductCostVersion.effective_at <= Transaction.created_at,
        ).order_by(ProductCostVersion.effective_at.desc()).limit(1).correlate(Transaction, *outer).scalar_subquery()

    items = select(func.sum(cost_of(TransactionItem.name, TransactionItem) * TransactionItem.quantity)).where(
        TransactionItem.transaction_id == Transaction.id,
    ).correlate(Transaction).scalar_subquery()
    return func.coalesce(items, cost_of(source_product_name()))


META_INVOICE_RATE = Decimal("12.15")


def tax_base(data) -> str:
    """Regras antigas não guardavam a base; 12,15% é a alíquota que a Meta aplica sobre a fatura."""
    return data.get("base") or ("invoice" if Decimal(data["rate"]) == META_INVOICE_RATE else "spend")


def meta_tax_on_spend(spend, data) -> Decimal:
    """R$ 1.000 de anúncio a 12,15% da fatura = R$ 138,30 (fatura de R$ 1.138,30), como no comunicado da Meta."""
    rate = Decimal(data["rate"]) / 100
    if tax_base(data) == "invoice":
        rate = rate / (1 - rate)
    return (spend * rate).quantize(CENT, rounding=ROUND_HALF_UP)


def meta_tax_for_account(rules, account_id, spend_by_currency):
    if not rules:
        return Decimal(0)
    total = Decimal(0)
    for currency, spend in spend_by_currency.items():
        if currency != "BRL":
            continue
        matching = [
            ({"all": 0, "currency": 1, "accounts": 2}[r.data["scope"]], r.id, r.data)
            for r in rules
            if r.data["scope"] == "all"
            or (r.data["scope"] == "currency" and r.data["currency"] == currency)
            or (r.data["scope"] == "accounts" and account_id in r.data["account_ids"])
        ]
        if matching:
            total += meta_tax_on_spend(spend, max(matching, key=lambda item: item[:2])[2])
    return total


def order_amounts(amount, gross, commission, platform):
    """Comissão conhecida e valor recebido de um pedido."""
    legacy = Decimal(str(amount))
    if commission is None and legacy > 0 and platform in (PaymentPlatform.KIWIFY, PaymentPlatform.PAYT):
        commission = legacy
    return commission, commission if commission is not None else gross if gross is not None else legacy


def order_fees(gross, commission, method, rules):
    """Taxas de um pedido e se faltou dado para calcular alguma delas."""
    total = Decimal(0)
    incomplete = False
    for rule in rules:
        # "Todas" vale também para carteiras digitais e outros meios que não são cartão, Pix nem boleto.
        if rule.data["method"] not in ("all", method):
            incomplete = incomplete or method is None
            continue
        if commission is not None and rule.data.get("included_in_commission", False):
            continue
        value = Decimal(rule.data["value"])
        if rule.data["type"] == "percentage":
            basis = gross if rule.data["basis"] == "gross" else commission
            if basis is None:
                incomplete = True
                continue
            value = basis * value / 100
        total += value.quantize(CENT, rounding=ROUND_HALF_UP)
    return total, incomplete


def sale_deductions(approved, rules):
    rows = approved.with_entities(
        Transaction.amount, Transaction.gross_amount, Transaction.commission_amount,
        Transaction.platform, Transaction.payment_method,
    ).yield_per(1000)
    gross_total = known_gross_total = received_total = fees_total = Decimal(0)
    missing_gross = missing_fee_data = 0
    for amount, gross, commission, platform, method in rows:
        commission, received = order_amounts(amount, gross, commission, platform)
        received_total += received
        gross_total += gross if gross is not None else Decimal(str(amount))
        missing_gross += gross is None
        if gross is not None:
            known_gross_total += gross
        fees, incomplete = order_fees(gross, commission, method, rules)
        fees_total += fees
        missing_fee_data += incomplete
    return {
        "gross_revenue": float(gross_total),
        "known_gross_revenue": float(known_gross_total),
        "received_revenue": float(received_total),
        "sale_fees": float(fees_total),
        "orders_without_gross": missing_gross,
        "orders_without_fee_data": missing_fee_data,
    }


def net_revenue_by(approved, bucket, rules):
    """Recebido menos taxas e custo de produto, agrupado por dia, mês ou campanha."""
    totals = {}
    rows = approved.with_entities(
        bucket, Transaction.amount, Transaction.gross_amount, Transaction.commission_amount,
        Transaction.platform, Transaction.payment_method, product_cost_for_order(),
    ).yield_per(1000)
    for key, amount, gross, commission, platform, method, cost in rows:
        commission, received = order_amounts(amount, gross, commission, platform)
        fees, _ = order_fees(gross, commission, method, rules)
        totals[key] = totals.get(key, Decimal(0)) + received - fees - (cost or 0)
    return totals


class CampaignProfit:
    """Lucro com as mesmas deduções do dashboard: taxas, custo de produto e imposto da Meta."""

    def __init__(self, db, transactions, account_of=None):
        self.fees = read_rules(db, "fee")
        self.taxes = read_rules(db, "tax")
        self.account_of = account_of or {}
        ids = [tx.id for tx in transactions]
        self.product_costs = dict(
            db.query(Transaction.id, product_cost_for_order()).filter(Transaction.id.in_(ids)).all()
        ) if ids else {}

    def order(self, tx) -> Decimal:
        commission, received = order_amounts(tx.amount, tx.gross_amount, tx.commission_amount, tx.platform)
        fees, _ = order_fees(tx.gross_amount, commission, tx.payment_method, self.fees)
        return received - fees - (self.product_costs.get(tx.id) or 0)

    def of(self, transactions, spend=0, campaign_id=None) -> float:
        spend = Decimal(str(spend))
        tax = meta_tax_for_account(self.taxes, self.account_of.get(campaign_id), {"BRL": spend})
        return float(sum((self.order(tx) for tx in transactions), Decimal(0)) - spend - tax)
