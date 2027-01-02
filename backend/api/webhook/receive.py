import json
import logging
import re
from hmac import compare_digest
from fastapi import APIRouter, Request, HTTPException, Depends
from sqlalchemy.orm import Session

from database.core.connection import get_db
from database.core.timezone import now_sp
from database.models.webhook_endpoint import WebhookEndpoint, WebhookPlatform
from integrations.webhook.kiwify import parse_kiwify_webhook
from integrations.webhook.payt import parse_payt_webhook
from integrations.webhook.schemas import IgnoredWebhook
from integrations.webhook.signature import signature_matches
from integrations.webhook.yampi import parse_yampi_webhook
from integrations.webhook.zedy import parse_zedy_webhook
from integrations.webhook.api_direct import parse_api_webhook
from integrations.webhook.processor import process_webhook_event
from integrations.webhook.test_emails import is_test_email

logger = logging.getLogger(__name__)
MAX_WEBHOOK_BYTES = 1024 * 1024

router = APIRouter(prefix="/webhook", tags=["webhook-receiver"])

PARSERS = {
    WebhookPlatform.KIWIFY: parse_kiwify_webhook,
    WebhookPlatform.PAYT: parse_payt_webhook,
    WebhookPlatform.API: parse_api_webhook,
    WebhookPlatform.YAMPI: parse_yampi_webhook,
    WebhookPlatform.ZEDY: parse_zedy_webhook,
}
STATUS_LABELS = {"approved": "Venda aprovada", "pending": "Pedido pendente", "refunded": "Reembolso",
                 "chargeback": "Chargeback", "trial": "Teste grátis"}


def _note_delivery(db: Session, endpoint: WebhookEndpoint, result: str) -> None:
    endpoint.last_event_at = now_sp()
    endpoint.last_event_result = result[:255]
    db.commit()


def _check_signature(db: Session, endpoint: WebhookEndpoint, request: Request, body: bytes) -> None:
    """Uma chave colada errada não pode derrubar as vendas: só passa a ser exigida depois de conferir uma vez."""
    if not endpoint.signing_secret:
        return
    endpoint.signature_ok = signature_matches(endpoint.platform, endpoint.signing_secret, request.headers, body)
    if endpoint.signature_ok:
        endpoint.signature_verified_at = endpoint.signature_verified_at or now_sp()
    elif endpoint.signature_verified_at:
        logger.warning("Assinatura inválida no endpoint %s", endpoint.id)
        _note_delivery(db, endpoint, "Recusado: a chave secreta não confere")
        raise HTTPException(status_code=401, detail="Assinatura inválida")
    db.commit()


@router.post("/{platform}/{slug}/{delivery_token}")
async def receive_webhook(
    platform: str,
    slug: str,
    delivery_token: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """Receive events authenticated with the endpoint delivery token."""
    # Validar plataforma
    platform_lower = platform.lower()
    try:
        platform_enum = WebhookPlatform(platform_lower)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Plataforma '{platform}' inválida")

    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", delivery_token):
        raise HTTPException(status_code=404, detail="Webhook não encontrado")

    # Buscar o endpoint pelo slug + plataforma
    endpoint = (
        db.query(WebhookEndpoint)
        .filter(
            WebhookEndpoint.slug == slug,
            WebhookEndpoint.platform == platform_enum,
        )
        .first()
    )

    if not endpoint or not endpoint.delivery_token or not compare_digest(endpoint.delivery_token, delivery_token):
        raise HTTPException(
            status_code=404,
            detail="Webhook não encontrado",
        )

    # Ler o body do POST
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_WEBHOOK_BYTES:
            raise HTTPException(status_code=413, detail="Webhook muito grande")
        body.extend(chunk)
    _check_signature(db, endpoint, request, bytes(body))
    try:
        payload = json.loads(body)
    except (ValueError, UnicodeError):
        raise HTTPException(status_code=400, detail="Payload JSON inválido")

    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Esperado um objeto JSON")

    logger.info("Webhook recebido para endpoint %s (%s)", endpoint.id, platform_enum.value)

    # Parsear com o parser correto
    parser = PARSERS.get(platform_enum)
    if not parser:
        raise HTTPException(status_code=400, detail="Parser não disponível")

    try:
        event = parser(payload)
    except (AttributeError, IndexError, KeyError, TypeError, ValueError, ArithmeticError) as exc:
        # Repetir o mesmo corpo não resolve, e a Yampi desliga o webhook após 30 falhas.
        logger.warning("Payload não reconhecido no endpoint %s (%s)", endpoint.id, type(exc).__name__)
        _note_delivery(db, endpoint, "Pedido recebido em formato não reconhecido")
        return {"status": "ignored", "message": "Formato não reconhecido"}
    if isinstance(event, IgnoredWebhook):
        _note_delivery(db, endpoint, event.reason)
        return {"status": "ok", "message": event.reason}
    if not event:
        raise HTTPException(
            status_code=422,
            detail="Não foi possível processar o payload recebido",
        )

    # Ignorar emails de teste das plataformas (PayT: yoda@testsuser.com, Kiwify: johndoe@example.com)
    if is_test_email(event.customer_email):
        logger.info("Webhook de teste ignorado")
        _note_delivery(db, endpoint, "Evento de teste recebido")
        return {"status": "ok", "message": "Webhook de teste ignorado"}

    # Injetar o slug do endpoint para identificar a conta de origem
    event.webhook_slug = slug

    # Processar o evento (salvar transação, customer, etc.)
    transaction = process_webhook_event(db, event)
    if event.recovery_only:
        result = "Pagamento recusado" if event.payment_status == "refused" else "Carrinho abandonado"
    else:
        result = STATUS_LABELS[transaction.status.value]
    _note_delivery(db, endpoint, result)

    return {"status": "ok", "message": "Webhook processado com sucesso"}
