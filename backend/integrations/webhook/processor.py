from datetime import timedelta
import logging
from sqlalchemy.orm import Session

from integrations.webhook.schemas import StandardizedWebhookEvent
from integrations.payment_method import normalize_payment_method
from integrations.webhook.auto_product import ensure_product_from_webhook
from database.models.customer import Customer
from database.models.transaction import PaymentPlatform, Transaction, TransactionStatus
from database.models.customer_product import CustomerProduct
from database.models.transaction_item import TransactionItem
from database.core.timezone import now_sp
from integrations.webhook.recovery_helper import (
    create_recovery_if_pending,
    mark_recovery_as_recovered,
)

logger = logging.getLogger(__name__)


def get_saopaulo_time():
    """Helper para pegar o tempo exato de São Paulo."""
    return now_sp()


PENDING_STATUSES = (TransactionStatus.PENDING, TransactionStatus.TRIAL)
CLOSED_STATUSES = (TransactionStatus.APPROVED, TransactionStatus.REFUNDED, TransactionStatus.CHARGEBACK)


def _status_after(current: TransactionStatus, event: StandardizedWebhookEvent) -> TransactionStatus:
    """Os provedores não garantem a ordem: um aviso atrasado não desfaz uma venda."""
    if event.status in PENDING_STATUSES and current in CLOSED_STATUSES:
        cancelled = event.platform == PaymentPlatform.YAMPI and event.original_status == "canceled"
        return TransactionStatus.REFUNDED if cancelled and current == TransactionStatus.APPROVED else current
    if event.status == TransactionStatus.APPROVED and current == TransactionStatus.REFUNDED:
        return current
    return event.status


def _save_items(db: Session, transaction: Transaction, event: StandardizedWebhookEvent) -> None:
    """Grava as quantidades uma vez; os avisos seguintes do mesmo pedido não duplicam."""
    if not event.items or db.query(TransactionItem.id).filter_by(transaction_id=transaction.id).first():
        return
    db.add_all(TransactionItem(transaction_id=transaction.id, name=item.name.strip(), quantity=item.quantity,
                               unit_price=item.unit_price) for item in event.items if item.name.strip())


def _open_recovery(db: Session, event: StandardizedWebhookEvent) -> None:
    """Abre a recuperação sem criar pedido nem cliente, a menos que a compra já tenha saído."""
    since = (event.occurred_at or now_sp()) - timedelta(days=1)
    bought = db.query(Transaction.id).filter(
        Transaction.customer_email == event.customer_email, Transaction.product_name == event.product_name,
        Transaction.status == TransactionStatus.APPROVED, Transaction.created_at >= since,
    ).first()
    if not bought:
        customer = db.query(Customer).filter(Customer.email == event.customer_email).first()
        create_recovery_if_pending(db, event, customer)
    db.commit()


def process_webhook_event(db: Session, event: StandardizedWebhookEvent):
    """
    Processa um evento padronizado de webhook, atualizando as tabelas:
    1. Customer (cria ou atualiza saldos se for compra aprovada)
    2. Transaction (registra a transação com suas utms)
    3. CustomerProduct (libera o produto para o usuário se não tinha e se for aprovada)
    4. Recovery (cria registro de recuperação se for pendente)
    """
    logger.info(f"Processando webhook event: {event.external_id} | Status: {event.status}")
    if event.recovery_only:
        _open_recovery(db, event)
        return None
    
    payment_method = normalize_payment_method(event.payment_method)

    # -------------------------------------------------------------
    # 1. PROCESSAMENTO DO CUSTOMER
    # -------------------------------------------------------------
    customer = db.query(Customer).filter(Customer.email == event.customer_email).first()
    
    if not customer:
        customer = Customer(
            external_id=event.customer_external_id,
            email=event.customer_email,
            name=event.customer_name,
            cpf=event.customer_cpf,
            phone=event.customer_phone,
            total_spent=0.0,
            total_orders=0
        )
        db.add(customer)
        db.flush()
    else:
        if event.customer_external_id and not customer.external_id:
            customer.external_id = event.customer_external_id
        if event.customer_name and not customer.name:
            customer.name = event.customer_name
        if event.customer_cpf and not customer.cpf:
            customer.cpf = event.customer_cpf
        if event.customer_phone and not customer.phone:
            customer.phone = event.customer_phone

    # -------------------------------------------------------------
    # 2. SE A TRANSAÇÃO JÁ EXISTIR
    # -------------------------------------------------------------
    existing_tx = db.query(Transaction).filter(Transaction.external_id == event.external_id).first()
    
    if existing_tx:
        # Aviso atrasado de um pedido já concluído também não abre recuperação.
        overtaken = event.status in PENDING_STATUSES and existing_tx.status in CLOSED_STATUSES
        event.status = _status_after(existing_tx.status, event)
        event.opens_recovery = event.opens_recovery and not overtaken
        logger.info(f"Transação {event.external_id} já existia. Status: {existing_tx.status} -> {event.status}")
        is_newly_approved = existing_tx.status != TransactionStatus.APPROVED and event.status == TransactionStatus.APPROVED
        is_newly_refunded = existing_tx.status == TransactionStatus.APPROVED and event.status in [TransactionStatus.REFUNDED, TransactionStatus.CHARGEBACK]
        
        if existing_tx.webhook_slug == event.webhook_slug:
            if payment_method and (not existing_tx.payment_method or is_newly_approved):
                existing_tx.payment_method = payment_method
            if event.status == TransactionStatus.APPROVED:
                for field in ("gross_amount", "commission_amount"):
                    value = getattr(event, field)
                    if value is not None:
                        setattr(existing_tx, field, value)
                if is_newly_approved:
                    existing_tx.amount = event.amount
                if event.product_name.strip() and (not existing_tx.product_name or is_newly_approved):
                    product = ensure_product_from_webhook(db, event)
                    existing_tx.product_name = event.product_name
                    if product:
                        existing_tx.product_id = product.id
            for field in ("utm_source", "utm_campaign", "utm_medium", "utm_content", "utm_term", "src"):
                value = getattr(event, field)
                if value and value.strip() and not (getattr(existing_tx, field) or "").strip():
                    setattr(existing_tx, field, value)
        existing_tx.status = event.status
        
        if is_newly_approved:
            customer.total_spent += event.amount
            customer.total_orders += 1
            customer.last_purchase_at = get_saopaulo_time()
            if not customer.first_purchase_at:
                customer.first_purchase_at = customer.last_purchase_at
            mark_recovery_as_recovered(db, event.customer_email, event.product_name, event.src)
                
        elif is_newly_refunded:
            customer.total_spent -= existing_tx.amount
            customer.total_orders -= 1
            if customer.total_orders < 0:
                customer.total_orders = 0
            if customer.total_spent < 0:
                customer.total_spent = 0.0

        create_recovery_if_pending(db, event, customer)
        if existing_tx.webhook_slug == event.webhook_slug:
            _save_items(db, existing_tx, event)
        db.commit()
        return existing_tx
    
    # -------------------------------------------------------------
    # 3. TRANSAÇÃO NOVA
    # -------------------------------------------------------------
    if event.status == TransactionStatus.APPROVED:
        customer.total_spent += event.amount
        customer.total_orders += 1
        customer.last_purchase_at = get_saopaulo_time()
        if not customer.first_purchase_at:
            customer.first_purchase_at = customer.last_purchase_at

    # Auto-criação de produto (se não existir, cria com checkout + alias)
    product = ensure_product_from_webhook(db, event)
    product_id_to_save = product.id if product else None
    
    amount_to_save = event.amount
    # Se for uma nova transação de chargeback/reembolso recebida direto (ex: reenvio webhooks de histórico)
    # e chegar aqui com 0, tentamos copiar da possível venda original usando email e nome do produto (já que external_id falhou).
    if event.status in [TransactionStatus.REFUNDED, TransactionStatus.CHARGEBACK] and amount_to_save == 0.0:
        original_tx = db.query(Transaction).filter(
            Transaction.customer_email == event.customer_email,
            Transaction.product_name == event.product_name,
            Transaction.status == TransactionStatus.APPROVED
        ).order_by(Transaction.id.desc()).first()
        
        if original_tx:
            amount_to_save = original_tx.amount
    
    new_tx = Transaction(
        external_id=event.external_id,
        platform=event.platform,
        status=event.status,
        amount=amount_to_save,
        gross_amount=event.gross_amount,
        commission_amount=event.commission_amount,
        payment_method=payment_method,
        customer_id=customer.id,
        product_id=product_id_to_save,
        product_name=event.product_name,
        customer_email=customer.email,
        utm_source=event.utm_source,
        utm_medium=event.utm_medium,
        utm_campaign=event.utm_campaign,
        utm_content=event.utm_content,
        utm_term=event.utm_term,
        src=event.src,
        webhook_slug=event.webhook_slug,
        checkout_url=event.checkout_url,
        order_bumps=event.order_bumps,
        # Pedido antigo avisado agora entra na data em que foi feito
        **({"created_at": event.occurred_at} if event.occurred_at else {}),
    )
    db.add(new_tx)
    db.flush()
    _save_items(db, new_tx, event)
    
    # -------------------------------------------------------------
    # 4. LIBERAR ACESSO AO PRODUTO (Junction CustomerProduct)
    # -------------------------------------------------------------
    if product and event.status == TransactionStatus.APPROVED:
        already_has = db.query(CustomerProduct).filter(
            CustomerProduct.customer_id == customer.id,
            CustomerProduct.product_id == product.id
        ).first()
        
        if not already_has:
            new_cp = CustomerProduct(
                customer_id=customer.id,
                product_id=product.id,
            )
            db.add(new_cp)

    # -------------------------------------------------------------
    # 5. CRIAR RECOVERY SE PENDENTE
    # -------------------------------------------------------------
    create_recovery_if_pending(db, event, customer)
    
    db.commit()
    logger.info(f"Webhook processado com sucesso. Transação: {new_tx.id}")
    return new_tx
