import copy
import os
import unittest
from datetime import datetime
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "dashboard-test-secret-set-without-production-credentials")

from api.dashboard.financial_rules import CampaignProfit
from database.models.transaction import PaymentPlatform, TransactionStatus as S
from integrations.webhook.processor import _status_after
from database.models.recovery import RecoveryType
from integrations.webhook.recovery_helper import classify_recovery_type
from integrations.webhook.schemas import IgnoredWebhook
from integrations.webhook.yampi import parse_yampi_webhook
from integrations.webhook.zedy import parse_zedy_webhook

# Exemplos resumidos das documentações oficiais, com dados fictícios.
ZEDY = {
    "eventType": "ORDER_PAID", "orderId": "Z-13CEM05RWG261", "paymentMethod": "pix", "status": "paid",
    "createdAt": "2026-07-02T02:28:11.318Z", "isTest": False,
    "customer": {"name": "Fulano", "email": "fulano@email.com", "phone": "21999998888", "document": "00000000000"},
    "products": [{"id": 1, "name": "Produto Exemplo", "quantity": 1, "priceInCents": 9700},
                 {"id": 2, "name": "Brinde", "quantity": 2, "priceInCents": 1000}],
    "trackingParameters": {"src": None, "utm_source": "FB", "utm_campaign": "Camp|11", "utm_medium": "Conj|21",
                           "utm_content": None, "utm_term": None},
    "commission": {"totalPriceInCents": 10700, "gatewayFeeInCents": 300, "userCommissionInCents": 10400},
}
YAMPI = {
    "event": "order.paid", "time": "2026-07-02 10:00:00", "merchant": {"id": 1, "alias": "loja"},
    "resource": {
        "id": 998, "number": 1001, "value_total": 199.90, "utm_source": "FB", "utm_campaign": "Camp|11",
        "utm_medium": None, "utm_content": None, "utm_term": None,
        "created_at": {"date": "2026-07-01 23:50:00.000000", "timezone_type": 3, "timezone": "America/Sao_Paulo"},
        "status": {"data": {"id": 4, "alias": "paid"}}, "statuses": {"data": [{"alias": "waiting_payment"}, {"alias": "paid"}]},
        "customer": {"data": {"name": "Cliente", "email": "cliente@exemplo.com", "cpf": "0", "phone": {"full_number": "5500000000000"}}},
        "items": {"data": [{"sku_id": 7, "price": 180, "quantity": 2, "sku": {"data": {"title": "Cinta Bege P"}}}]},
        "transactions": {"data": [{"status": "paid", "captured": True, "amount": 199.9, "payment": {"data": {"alias": "credit_card"}}}]},
        "payments": [{"alias": "credit_card"}],
    },
}


def yampi(alias, event="order.status.updated", history=(), captured=False):
    payload = copy.deepcopy(YAMPI)
    payload["event"] = event
    payload["resource"]["status"]["data"]["alias"] = alias
    payload["resource"]["statuses"]["data"] = [{"alias": value} for value in history]
    payload["resource"]["transactions"]["data"][0].update(captured=captured, status="paid" if captured else "waiting_payment")
    return parse_yampi_webhook(payload)


class ZedyTests(unittest.TestCase):
    def test_paid_order_uses_cents_and_sao_paulo_time(self):
        event = parse_zedy_webhook(ZEDY)
        self.assertEqual((event.status, event.amount, event.gross_amount), (S.APPROVED, 107.0, Decimal("107")))
        self.assertEqual(event.occurred_at, datetime(2026, 7, 1, 23, 28, 11, 318000))
        self.assertEqual((event.utm_campaign, event.product_name, event.payment_method), ("Camp|11", "Produto Exemplo", "pix"))
        self.assertEqual(event.order_bumps, [{"name": "Brinde", "amount": 10.0}])
        self.assertEqual([(item.name, item.quantity) for item in event.items], [("Produto Exemplo", 1), ("Brinde", 2)])
        # A taxa vem das regras cadastradas em Taxas, sem descontar duas vezes.
        self.assertIsNone(event.commission_amount)

    def test_other_events(self):
        created = parse_zedy_webhook({**ZEDY, "eventType": "ORDER_CREATED", "status": "waiting_payment"})
        self.assertEqual((created.status, created.payment_method, created.opens_recovery), (S.PENDING, None, False))
        cart = parse_zedy_webhook({**ZEDY, "eventType": "CART_ABANDONED", "status": "waiting_payment"})
        self.assertEqual((cart.original_status, cart.opens_recovery), ("abandoned", True))
        self.assertEqual(parse_zedy_webhook({**ZEDY, "status": "refunded"}).status, S.REFUNDED)
        self.assertIsInstance(parse_zedy_webhook({**ZEDY, "isTest": True}), IgnoredWebhook)


class YampiTests(unittest.TestCase):
    def test_paid_order(self):
        event = parse_yampi_webhook(YAMPI)
        self.assertEqual((event.external_id, event.status, event.amount), ("yampi-998", S.APPROVED, 199.9))
        self.assertEqual((event.product_name, event.payment_method), ("Cinta Bege P", "credit_card"))
        self.assertEqual(event.occurred_at, datetime(2026, 7, 1, 23, 50))

        self.assertEqual([(item.name, item.quantity) for item in event.items], [("Cinta Bege P", 2)])

    def test_removes_codes_added_by_other_trackers(self):
        payload = copy.deepcopy(YAMPI)
        payload["resource"].update(utm_source="FBjLj" + "a1" * 12, utm_content="Anúncio|31::IwAR0x::")
        event = parse_yampi_webhook(payload)
        self.assertEqual((event.utm_source, event.utm_content), ("FB", "Anúncio|31"))

    def test_status_flow(self):
        self.assertEqual(yampi("waiting_payment", "order.created").status, S.PENDING)
        self.assertEqual(yampi("delivered").status, S.APPROVED)
        self.assertEqual(yampi("cancelled").status, S.PENDING)
        self.assertEqual(yampi("cancelled", history=["paid"]).status, S.REFUNDED)
        self.assertEqual(yampi("cancelled", captured=True).status, S.REFUNDED)
        self.assertIsInstance(parse_yampi_webhook({"event": "product.updated", "resource": {}}), IgnoredWebhook)

    def test_cart_and_refused_payment_open_recovery_only(self):
        items = YAMPI["resource"]["items"]
        cart = parse_yampi_webhook({"event": "cart.reminder", "resource": {
            "id": 5, "totalizers": {"total": 180}, "items": items, "tracking_data": {"name": "Ana", "email": "ana@exemplo.com"}}})
        self.assertEqual((cart.recovery_only, cart.original_status, cart.amount, cart.customer_email, cart.product_name),
                         (True, "abandoned", 180.0, "ana@exemplo.com", "Cinta Bege P"))
        refused = parse_yampi_webhook({"event": "transaction.payment.refused", "resource": {
            "id": 6, "amount": 199.9, "payment": {"data": {"alias": "credit_card"}},
            "customer": {"data": {"email": "ana@exemplo.com"}}, "cart": {"data": {"items": items}}}})
        self.assertEqual((refused.recovery_only, refused.payment_status, refused.amount), (True, "refused", 199.9))
        self.assertEqual(classify_recovery_type(refused), RecoveryType.DECLINED_CARD)
        self.assertEqual(classify_recovery_type(cart), RecoveryType.ABANDONED_CART)
        self.assertIsInstance(parse_yampi_webhook({"event": "cart.reminder", "resource": {"id": 7, "items": items}}), IgnoredWebhook)

    def test_late_notice_does_not_undo_a_sale(self):
        self.assertEqual(_status_after(S.APPROVED, yampi("waiting_payment")), S.APPROVED)
        self.assertEqual(_status_after(S.APPROVED, yampi("cancelled")), S.REFUNDED)
        self.assertEqual(_status_after(S.REFUNDED, parse_zedy_webhook(ZEDY)), S.REFUNDED)
        self.assertEqual(_status_after(S.PENDING, parse_zedy_webhook(ZEDY)), S.APPROVED)


class CampaignProfitTests(unittest.TestCase):
    def test_discounts_fees_product_and_tax(self):
        rule = lambda **data: SimpleNamespace(id=1, data=data)
        fees = [rule(method="card", basis="gross", type="percentage", value="4.99", included_in_commission=False),
                rule(method="card", basis="gross", type="fixed", value="0.99", included_in_commission=False)]
        taxes = [rule(scope="all", currency=None, account_ids=[], rate="10")]
        with patch("api.dashboard.financial_rules.read_rules", side_effect=lambda db, kind: fees if kind == "fee" else taxes):
            costs = CampaignProfit(None, [], {"11": 1})
        sale = SimpleNamespace(id=5, amount=100.0, gross_amount=Decimal("100"), commission_amount=None,
                               platform=PaymentPlatform.YAMPI, payment_method="card")
        costs.product_costs = {5: Decimal("20")}
        # 100 - 4,99 - 0,99 - 20 - 30 de anúncio - 3 de imposto
        self.assertAlmostEqual(costs.of([sale], 30, "11"), 41.02)


if __name__ == "__main__":
    unittest.main()
