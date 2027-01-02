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
    financial_settings, meta_tax_for_account, meta_tax_on_spend, net_revenue_by, order_fees, product_cost_for_order, sale_deductions, save_product,
)
from database.models.transaction import Transaction, TransactionStatus
from database.models.transaction_item import TransactionItem
from integrations.webhook.yampi import parse_yampi_webhook
from integrations.webhook.zedy import parse_zedy_webhook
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

    def test_store_order_with_bumps_costs_each_product(self):
        """2 aparelhos + e-book + colchonete, na Yampi e na Zedy, custam produto a produto."""
        cart = [("Aparelho Abdominal", 2), ("E-book", 1), ("Colchonete", 1)]
        yampi = parse_yampi_webhook({"event": "order.paid", "resource": {
            "id": 1, "value_total": 300, "status": {"data": {"alias": "paid"}},
            "customer": {"data": {"email": "a@exemplo.com"}},
            "items": {"data": [{"price": 1, "quantity": q, "sku": {"data": {"title": n}}} for n, q in cart]}}})
        zedy = parse_zedy_webhook({"eventType": "ORDER_PAID", "orderId": "Z-1", "status": "paid",
            "customer": {"email": "a@exemplo.com"}, "commission": {"totalPriceInCents": 30000},
            "products": [{"name": n, "quantity": q, "priceInCents": 100} for n, q in cart]})
        self.db.add_all(ProductCostVersion(source_name=n, effective_at=datetime(1900, 1, 1), amount=v)
                        for n, v in (("Aparelho Abdominal", Decimal("49.90")), ("E-book", 0), ("Colchonete", Decimal("20"))))
        for order, event in enumerate((yampi, zedy), start=1):
            self.add_order(event.product_name)
            self.db.add_all(TransactionItem(transaction_id=order, name=i.name, quantity=i.quantity) for i in event.items)
        self.db.flush()
        costs = [float(cost) for _, cost in self.db.query(Transaction.id, product_cost_for_order()).all()]
        total = self.db.query(Transaction).with_entities(func.sum(product_cost_for_order()), func.count(Transaction.id)).one()
        self.assertEqual(float(total[0]), 239.60)
        self.assertEqual(costs, [119.80, 119.80])  # 2 x 49,90 + 0 + 20
        self.assertEqual([row["source_name"] for row in financial_settings(self.db)["products"]],
                         ["Aparelho Abdominal", "Colchonete", "E-book"])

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
                                  "sale_fees": 19.5, "orders_without_gross": 1, "orders_without_fee_data": 1})

    def test_store_fees_for_each_payment_method(self):
        """As cinco taxas do print: cartão 4,99% + 0,99 + 2,49%; Pix 1% + 0,99. Venda de R$ 200."""
        fee = lambda method, kind, value: SimpleNamespace(data={"method": method, "basis": "gross", "type": kind, "value": value})
        rules = [fee("card", "percentage", "4.99"), fee("card", "fixed", "0.99"), fee("card", "percentage", "2.49"),
                 fee("pix", "percentage", "1"), fee("pix", "fixed", "0.99")]
        charged = {method: order_fees(Decimal(200), None, method, rules) for method in ("card", "pix", "boleto", "other", None)}
        self.assertEqual(charged, {"card": (Decimal("15.95"), False), "pix": (Decimal("2.99"), False),
                                   "boleto": (0, False), "other": (0, False), None: (0, True)})
        self.add_order("Cinta", method="card", gross=200, commission=None)
        self.add_order("Cinta", method="pix", gross=200, commission=None)
        approved = self.db.query(Transaction).filter(Transaction.status == TransactionStatus.APPROVED)
        totals = sale_deductions(approved, rules)
        by_day = net_revenue_by(approved, Transaction.status, rules)
        # Total do dashboard e soma por período/campanha têm de bater no centavo.
        self.assertEqual(sum(by_day.values()), Decimal(str(totals["received_revenue"])) - Decimal(str(totals["sale_fees"])))
        self.assertEqual(totals["sale_fees"], 18.94)

    def test_meta_tax_precedence_and_brl_only(self):
        rules = [SimpleNamespace(id=index, data={"scope": scope, "rate": rate, "currency": "BRL", "account_ids": [7]})
                 for index, (scope, rate) in enumerate([("all", "12.15"), ("currency", "10"), ("accounts", "8")])]
        spend = {"BRL": Decimal("100"), "USD": Decimal("100")}
        self.assertEqual(meta_tax_for_account([], 7, spend), 0)
        self.assertEqual(meta_tax_for_account(rules[:1], 7, spend), Decimal("13.83"))
        # Exemplo do comunicado da Meta: R$ 1.000 no gerenciador, R$ 1.138,30 na fatura.
        self.assertEqual(meta_tax_on_spend(Decimal(1000), {"rate": "12.15", "base": "invoice"}), Decimal("138.30"))
        self.assertEqual(meta_tax_on_spend(Decimal(1000), {"rate": "13.83"}), Decimal("138.30"))
        self.assertEqual(meta_tax_on_spend(Decimal(1000), {"rate": "12.15", "base": "spend"}), Decimal("121.50"))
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
