"""Webhooks da Zedy. Referência: https://app.zedy.com.br/docs#webhooks"""
from decimal import Decimal
from typing import Any

from database.models.transaction import PaymentPlatform, TransactionStatus
from integrations.webhook.schemas import IgnoredWebhook, StandardizedWebhookEvent, parse_event_time

STATUS = {
    "paid": TransactionStatus.APPROVED,
    "refunded": TransactionStatus.REFUNDED,
    "waiting_payment": TransactionStatus.PENDING,
    "refused": TransactionStatus.PENDING,
}
# Antes de escolher o pagamento o cliente ainda não tem forma de pagamento definida.
WITHOUT_PAYMENT = {"ORDER_CREATED", "CART_ABANDONED"}


def parse_zedy_webhook(payload: dict[str, Any]) -> StandardizedWebhookEvent | IgnoredWebhook:
    if payload.get("isTest"):
        return IgnoredWebhook("Evento de teste recebido")
    event_type = str(payload.get("eventType") or "")
    raw_status = str(payload.get("status") or "").lower()
    status = STATUS.get(raw_status)
    if status is None and event_type == "CART_ABANDONED":
        status = TransactionStatus.PENDING
    if status is None:
        return IgnoredWebhook("Status de pedido desconhecido")

    customer = payload.get("customer") or {}
    products = payload.get("products") or []
    tracking = payload.get("trackingParameters") or {}
    main = products[0] if products else {}
    items = [{"name": str(item["name"])[:255], "quantity": int(item.get("quantity") or 1),
              "unit_price": Decimal(str(item.get("priceInCents") or 0)) / 100} for item in products if item.get("name")]
    total = Decimal(str((payload.get("commission") or {}).get("totalPriceInCents") or 0)) / 100
    original = "abandoned" if event_type == "CART_ABANDONED" else raw_status

    return StandardizedWebhookEvent(
        external_id=str(payload["orderId"]),
        platform=PaymentPlatform.ZEDY,
        status=status,
        amount=float(total),
        gross_amount=total,
        original_status=original,
        payment_status="refused" if original == "refused" else None,
        payment_method=None if event_type in WITHOUT_PAYMENT else payload.get("paymentMethod"),
        product_external_id=str(main.get("id") or ""),
        product_name=str(main.get("name") or ""),
        product_price=float(main.get("priceInCents") or 0) / 100,
        customer_email=customer.get("email"),
        customer_name=customer.get("name"),
        customer_cpf=customer.get("document"),
        customer_phone=customer.get("phone"),
        **{key: tracking.get(key) for key in (
            "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "src")},
        order_bumps=[{"name": item.get("name"), "amount": float(item.get("priceInCents") or 0) / 100}
                     for item in products[1:]],
        items=items,
        occurred_at=parse_event_time(payload.get("createdAt")),
        opens_recovery=event_type != "ORDER_CREATED",
    )
