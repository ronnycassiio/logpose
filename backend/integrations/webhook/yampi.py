"""Webhooks da Yampi. Referência: https://docs.yampi.com.br/api-reference/introduction-webhook"""
from decimal import Decimal
from typing import Any

from database.models.transaction import PaymentPlatform, TransactionStatus
from integrations.webhook.schemas import IgnoredWebhook, StandardizedWebhookEvent, parse_event_time

ORDER_EVENTS = {"order.created", "order.updated", "order.paid", "order.status.updated"}
# Depois de pago, o pedido segue por separação, nota e entrega: continua sendo venda aprovada.
PAID = {"paid", "invoiced", "handling_products", "ready_for_shipping", "on_carriage", "shipment_exception", "delivered"}
CANCELLED = {"cancelled", "canceled", "refunded"}


def _data(node: Any) -> Any:
    """A Yampi embrulha os relacionamentos em {"data": ...}."""
    return node.get("data") if isinstance(node, dict) else None


def _items(node: Any) -> list[dict]:
    return [{"name": str((_data(item.get("sku")) or {}).get("title") or item.get("item_sku") or ""),
             "amount": float(item.get("price") or 0)} for item in _data(node) or []]


def _parse_cart(event_type: str, resource: dict) -> StandardizedWebhookEvent | IgnoredWebhook:
    """Carrinho abandonado ou cartão recusado antes de existir um pedido."""
    refused = event_type == "transaction.payment.refused"
    cart = (_data(resource.get("cart")) or {}) if refused else resource
    customer = _data(resource.get("customer")) or _data(cart.get("customer")) or {}
    contact = cart.get("tracking_data") or {}
    email = customer.get("email") or contact.get("email")
    items = _items(cart.get("items"))
    if not email or not items:
        return IgnoredWebhook("Carrinho sem e-mail ou produto: não há como recuperar")
    amount = resource.get("amount") if refused else (cart.get("totalizers") or {}).get("total")
    total = Decimal(str(amount or 0)).quantize(Decimal("0.01"))
    phone = customer.get("phone") or {}
    payment = (_data(resource.get("payment")) or {}).get("alias") or cart.get("payment_alias")
    return StandardizedWebhookEvent(
        external_id=f"yampi-{'tentativa' if refused else 'carrinho'}-{resource['id']}",
        platform=PaymentPlatform.YAMPI,
        status=TransactionStatus.PENDING,
        amount=float(total),
        gross_amount=total,
        original_status="refused" if refused else "abandoned",
        payment_status="refused" if refused else None,
        payment_method=payment if refused else None,
        product_external_id="",
        product_name=items[0]["name"],
        customer_email=email,
        customer_name=customer.get("name") or contact.get("name"),
        customer_phone=phone.get("full_number") if isinstance(phone, dict) else str(phone),
        occurred_at=parse_event_time(cart.get("created_at")),
        recovery_only=True,
    )


def parse_yampi_webhook(payload: dict[str, Any]) -> StandardizedWebhookEvent | IgnoredWebhook:
    event_type = str(payload.get("event") or "")
    if event_type in ("cart.reminder", "transaction.payment.refused"):
        return _parse_cart(event_type, payload["resource"])
    if event_type not in ORDER_EVENTS:
        return IgnoredWebhook(f"Evento não usado: {event_type[:60] or 'sem nome'}")

    order = payload["resource"]
    alias = str((_data(order.get("status")) or {}).get("alias") or "").lower()
    history = {str(entry.get("alias") or "").lower() for entry in _data(order.get("statuses")) or []}
    transactions = _data(order.get("transactions")) or []
    was_paid = bool(history & PAID) or any(tx.get("captured") for tx in transactions)
    if alias in CANCELLED:
        # A Yampi não tem status de reembolso: cancelar um pedido pago é devolver a venda.
        status = TransactionStatus.REFUNDED if was_paid else TransactionStatus.PENDING
    elif alias == "chargeback":
        status = TransactionStatus.CHARGEBACK
    elif alias in PAID or event_type == "order.paid":
        status = TransactionStatus.APPROVED
    else:
        status = TransactionStatus.PENDING

    payments = [(_data(tx.get("payment")) or {}).get("alias") for tx in transactions if tx.get("status") == "paid"]
    payments += [(_data(tx.get("payment")) or {}).get("alias") for tx in transactions[::-1]]
    payments += [item.get("alias") for item in order.get("payments") or []]
    payment = next((value for value in payments if value), None)
    customer = _data(order.get("customer")) or {}
    phone = customer.get("phone") or {}
    items = _data(order.get("items")) or []
    lines = _items(order.get("items"))
    quantities = [{"name": line["name"][:255], "quantity": int(item.get("quantity") or 1),
                   "unit_price": Decimal(str(item.get("price") or 0)).quantize(Decimal("0.01"))}
                  for line, item in zip(lines, items) if line["name"]]
    main = lines[0] if lines else {"name": "", "amount": 0.0}
    total = Decimal(str(order.get("value_total") or 0)).quantize(Decimal("0.01"))

    return StandardizedWebhookEvent(
        external_id=f"yampi-{order['id']}",
        platform=PaymentPlatform.YAMPI,
        status=status,
        amount=float(total),
        gross_amount=total,
        original_status="canceled" if alias in CANCELLED else alias,
        payment_status="refused" if alias == "refused" else None,
        payment_method=payment,
        product_external_id=str(items[0].get("sku_id") or "") if items else "",
        product_name=main["name"],
        product_price=main["amount"],
        customer_email=customer.get("email"),
        customer_name=customer.get("name"),
        customer_cpf=customer.get("cpf"),
        customer_phone=phone.get("full_number") if isinstance(phone, dict) else str(phone),
        **{key: order.get(key) for key in (
            "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term")},
        order_bumps=lines[1:],
        items=quantities,
        occurred_at=parse_event_time(order.get("created_at")),
        # No cartão a resposta sai em seguida; só Pix e boleto em aberto são recuperação.
        opens_recovery=alias == "refused" or (alias not in CANCELLED and payment != "credit_card"),
    )
