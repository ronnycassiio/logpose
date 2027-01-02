import os
import unittest
from datetime import datetime
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "dashboard-test-secret-set-without-production-credentials")

from sqlalchemy import create_engine, func, text
from sqlalchemy.orm import Session

from api.dashboard.financial_rules import (
    ProductCostProfile, ProductCostVersion, ProductInput, FinancialRule,
    financial_settings, meta_tax_for_account, product_cost_for_order, sale_deductions, save_product,
)
from database.models.transaction import Transaction, TransactionStatus
from database.models.transaction_item import TransactionItem
from integrations.webhook.kiwify import parse_kiwify_webhook


class FinancialRulesTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        self.addCleanup(self.engine.dispose)
        for model in (ProductCostProfile, ProductCostVersion, FinancialRule, TransactionItem):
            model.__table__.create(self.engine)
        self.db = Session(self.engine)
        self.addCleanup(self.db.close)
        self.db.execute(text("CREATE TABLE facebook_accounts (id INTEGER PRIMARY KEY, label TEXT)"))
        self.db.execute(text("""CREATE TABLE transactions (
            id INTEGER PRIMARY KEY, status TEXT, product_name TEXT, created_at DATETIME,
            amount NUMERIC, gross_amount NUMERIC, commission_amount NUMERIC, platform TEXT, payment_method TEXT
        )"""))

    def add_order(self, name, date="2026-10-12", method="pix", status="APPROVED", gross=250, commission=230):
        self.db.execute(text("""INSERT INTO transactions
            (status, product_name, created_at, amount, gross_amount, commission_amount, platform, payment_method)
            VALUES (:status, :name, :date, 230, :gross, :commission, 'API', :method)"""),
            {"status": status, "name": name, "date": date, "method": method, "gross": gross, "commission": commission})

    def test_deduplication_and_cost_history(self):
        for _ in range(20):
            self.add_order("Cinta Bege P")
        self.add_order("Cinta Preta M")
        self.add_order("Cinta Bege P", status="PENDING")
        configuration = financial_settings(self.db)
        self.assertEqual([(row["source_name"], row["sales"], row["amount"]) for row in configuration["products"]],
                         [("Cinta Bege P", 20, 0), ("Cinta Preta M", 1, 0)])

        def save(amount, apply):
            save_product(ProductInput(source_name="Cinta Bege P", display_name="Bege P – campanha",
                         recurrence="none", amount=amount, apply=apply), self.db)

        approved = self.db.query(Transaction).filter(Transaction.status == TransactionStatus.APPROVED)
        total = approved.with_entities(func.sum(product_cost_for_order()))
        with patch("api.dashboard.financial_rules.now_sp", return_value=datetime(2026, 10, 13, 12)):
            save(50, "all")
            self.assertEqual(total.scalar(), Decimal("1000.00"))
            save(60, "next")
            self.assertEqual(total.scalar(), Decimal("1000.00"))
            self.add_order("Cinta Bege P", date="2026-10-14")
            self.assertEqual(total.scalar(), Decimal("1060.00"))
            save(40, "all")
        self.assertEqual(total.scalar(), Decimal("840.00"))
        self.assertEqual(financial_settings(self.db)["products"][0]["display_name"], "Bege P – campanha")
        with patch("api.dashboard.financial_rules.now_sp", return_value=datetime(2026, 10, 15, 12)):
            save(0, "next")
        self.add_order("Cinta Bege P", date="2026-10-16")
        self.assertEqual(total.scalar(), Decimal("840.00"))
        save(0, "all")
        self.assertEqual(total.scalar(), Decimal("0.00"))
        self.assertEqual(financial_settings(self.db)["products"][0]["sales"], 22)

    def test_product_cost_multiplies_units_and_sums_products(self):
        self.add_order("Bege")
        self.add_order("Bege")
        self.db.add_all([
            ProductCostVersion(source_name="Bege", effective_at=datetime(1900, 1, 1), amount=10),
            ProductCostVersion(source_name="Preta", effective_at=datetime(1900, 1, 1), amount=7),
            TransactionItem(transaction_id=2, name="Bege", quantity=3), TransactionItem(transaction_id=2, name="Preta", quantity=2),
        ])
        self.db.flush()
        costs = dict(self.db.query(Transaction.id, product_cost_for_order()).all())
        # Sem itens informados vale uma unidade; com itens, 3 x 10 + 2 x 7.
        self.assertEqual({key: float(value) for key, value in costs.items()}, {1: 10.0, 2: 44.0})
        self.assertEqual([(row["source_name"], row["sales"]) for row in financial_settings(self.db)["products"]], [("Bege", 2), ("Preta", 1)])

    def test_fees_by_method_and_missing_base(self):
        self.add_order("Bege", method="pix")
        self.add_order("Preta", method="card", gross=None)
        self.add_order("Boleto", method="boleto", commission=None)
        self.add_order("Outro", method="other")
        self.add_order("Pendente", method="pix", status="PENDING")
        rules = [SimpleNamespace(data={
            "method": method, "basis": basis, "type": kind, "value": value, "included_in_commission": included,
        }) for method, basis, kind, value, included in (
            ("all", "gross", "fixed", "2.00", False),
            ("pix", "commission", "percentage", "5", False),
            ("card", "gross", "percentage", "5", False),
            ("pix", "gross", "fixed", "2.00", True),
        )]
        totals = sale_deductions(self.db.query(Transaction).filter(Transaction.status == TransactionStatus.APPROVED), rules)
        self.assertEqual(totals, {"gross_revenue": 980, "received_revenue": 940, "known_gross_revenue": 750,
                                  "sale_fees": 17.5, "orders_without_gross": 1, "orders_without_fee_data": 1})

    def test_meta_tax_precedence_and_brl_only(self):
        rules = [SimpleNamespace(id=index, data={"scope": scope, "rate": rate, "currency": "BRL", "account_ids": [7]})
                 for index, (scope, rate) in enumerate([("all", "12.15"), ("currency", "10"), ("accounts", "8")])]
        spend = {"BRL": Decimal("100"), "USD": Decimal("100")}
        self.assertEqual(meta_tax_for_account([], 7, spend), 0)
        self.assertEqual(meta_tax_for_account(rules[:1], 7, spend), Decimal("12.15"))
        self.assertEqual(meta_tax_for_account(rules, 7, spend), Decimal("8.00"))
        self.assertEqual(meta_tax_for_account(rules, 3, spend), Decimal("10.00"))

    def test_kiwify_keeps_gross_and_commission_separate(self):
        event = parse_kiwify_webhook({
            "order_id": "demo-order", "order_status": "paid",
            "Commissions": {"charge_amount": 25000, "my_commission": 23000, "product_base_price": 24000},
            "Product": {"product_id": "demo-product", "product_name": "Bege P"},
            "Customer": {"email": "fixture@example.com"},
        })
        self.assertIsNotNone(event)
        self.assertEqual((event.gross_amount, event.commission_amount, event.product_price), (250, 230, 240))
