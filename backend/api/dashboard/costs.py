"""Merchant-entered costs for the main product of each sale and per-checkout fees."""
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import Column, ForeignKey, Integer, Numeric, String, func
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from api.auth.deps import require_role
from database.core.connection import Base, get_db
from database.models.admin import UserRole
from database.models.product import Product
from database.models.transaction import PaymentPlatform, Transaction, TransactionStatus

router = APIRouter(prefix="/dashboard/costs", tags=["dashboard"])


class ProductCost(Base):
    __tablename__ = "dashboard_product_costs"

    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), primary_key=True)
    amount = Column(Numeric(12, 2), nullable=False)


class CheckoutCost(Base):
    __tablename__ = "dashboard_checkout_costs"

    platform = Column(String(32), primary_key=True)
    rate = Column(Numeric(7, 4), nullable=False)
    fixed = Column(Numeric(12, 2), nullable=False)


class ProductCostInput(BaseModel):
    amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)


class CheckoutCostInput(BaseModel):
    rate: Decimal = Field(ge=0, le=100, max_digits=7, decimal_places=4)
    fixed: Decimal = Field(ge=0, max_digits=12, decimal_places=2)


can_edit = require_role(UserRole.owner, UserRole.admin)


@router.get("")
def get_costs(db: Session = Depends(get_db), _=Depends(can_edit)):
    products = db.query(Product.id, Product.name, ProductCost.amount).outerjoin(ProductCost).order_by(Product.name).all()
    fees = {row.platform: row for row in db.query(CheckoutCost).all()}
    return {
        "products": [{"id": product.id, "name": product.name,
                      "amount": float(product.amount) if product.amount is not None else None} for product in products],
        "fees": [{"platform": platform.value, "rate": float(fees[platform.value].rate) if platform.value in fees else 0,
                  "fixed": float(fees[platform.value].fixed) if platform.value in fees else 0}
                 for platform in PaymentPlatform],
    }


@router.put("/products/{product_id}", status_code=204)
def set_product_cost(product_id: int, body: ProductCostInput, db: Session = Depends(get_db), _=Depends(can_edit)):
    if not db.query(Product.id).filter(Product.id == product_id).with_for_update().first():
        raise HTTPException(404, "Produto não encontrado.")
    statement = insert(ProductCost).values(product_id=product_id, amount=body.amount)
    db.execute(statement.on_conflict_do_update(index_elements=[ProductCost.product_id], set_={"amount": body.amount}))
    db.commit()


@router.put("/fees/{platform}", status_code=204)
def set_checkout_cost(platform: PaymentPlatform, body: CheckoutCostInput, db: Session = Depends(get_db), _=Depends(can_edit)):
    values = body.model_dump()
    statement = insert(CheckoutCost).values(platform=platform.value, **values)
    db.execute(statement.on_conflict_do_update(index_elements=[CheckoutCost.platform], set_=values))
    db.commit()


def summarize_costs(base):
    approved = base.filter(Transaction.status == TransactionStatus.APPROVED)
    product_rows = approved.outerjoin(ProductCost, ProductCost.product_id == Transaction.product_id).with_entities(
        func.sum(ProductCost.amount),
        func.count(Transaction.id) - func.count(ProductCost.amount),
    ).one()
    return {
        "product_cost": float(product_rows[0] or 0),
        "orders_without_product_cost": int(product_rows[1] or 0),
    }
