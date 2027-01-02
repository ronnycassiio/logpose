"""Itens de um pedido, com a quantidade comprada de cada produto."""
from sqlalchemy import Column, ForeignKey, Integer, Numeric, String

from database.core.connection import Base


class TransactionItem(Base):
    __tablename__ = "transaction_items"

    id = Column(Integer, primary_key=True, autoincrement=True)
    transaction_id = Column(Integer, ForeignKey("transactions.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), nullable=False, index=True)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Numeric(14, 2), nullable=True)
