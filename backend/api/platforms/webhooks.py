import secrets
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from datetime import datetime

from database.core.connection import get_db
from database.models.webhook_endpoint import WebhookEndpoint, WebhookPlatform
from api.auth.deps import require_role
from database.models.admin import UserRole
from integrations.webhook.signature import SIGNED_PLATFORMS

router = APIRouter(prefix="/platforms", tags=["platforms"])


class WebhookCreate(BaseModel):
    platform: str
    name: str


class WebhookResponse(BaseModel):
    id: int
    slug: str
    delivery_token: str | None
    platform: str
    name: str
    created_at: datetime | None = None
    last_event_at: datetime | None = None
    last_event_result: str | None = None
    # none: sem chave; waiting: aguardando a primeira entrega; ok: conferida; mismatch: não confere
    signature: str | None = None


class WebhookName(BaseModel):
    name: str = Field(min_length=1, max_length=100)


class WebhookSecret(BaseModel):
    secret: str | None = Field(None, max_length=500)


def _response(endpoint: WebhookEndpoint) -> WebhookResponse:
    """A chave secreta nunca volta para o navegador, só a situação dela."""
    signature = None
    if endpoint.platform in SIGNED_PLATFORMS:
        signature = ("none" if not endpoint.signing_secret else "waiting" if endpoint.signature_ok is None
                     else "ok" if endpoint.signature_ok else "mismatch")
    return WebhookResponse(
        id=endpoint.id, slug=endpoint.slug, delivery_token=endpoint.delivery_token, platform=endpoint.platform.value,
        name=endpoint.name, created_at=endpoint.created_at, last_event_at=endpoint.last_event_at,
        last_event_result=endpoint.last_event_result, signature=signature)


@router.get("/webhooks", response_model=list[WebhookResponse])
def list_webhooks(
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    endpoints = db.query(WebhookEndpoint).order_by(WebhookEndpoint.id.desc()).all()
    return [_response(endpoint) for endpoint in endpoints]


@router.post("/webhooks", response_model=WebhookResponse, status_code=201)
def create_webhook(
    payload: WebhookCreate,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    platform_value = payload.platform.lower()
    if platform_value not in [p.value for p in WebhookPlatform]:
        raise HTTPException(status_code=400, detail="Plataforma inválida")

    slug = uuid.uuid4().hex

    endpoint = WebhookEndpoint(
        slug=slug,
        delivery_token=secrets.token_urlsafe(32),
        platform=WebhookPlatform(platform_value),
        name=payload.name,
    )
    db.add(endpoint)
    db.commit()
    db.refresh(endpoint)

    return _response(endpoint)


@router.patch("/webhooks/{webhook_id}", response_model=WebhookResponse)
def rename_webhook(
    webhook_id: int,
    payload: WebhookName,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    endpoint = db.get(WebhookEndpoint, webhook_id)
    if not endpoint:
        raise HTTPException(status_code=404, detail="Webhook não encontrado")
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Informe um nome")
    endpoint.name = name
    db.commit()
    return _response(endpoint)


@router.delete("/webhooks/{webhook_id}", status_code=204)
def delete_webhook(
    webhook_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    endpoint = db.query(WebhookEndpoint).filter(WebhookEndpoint.id == webhook_id).first()
    if not endpoint:
        raise HTTPException(status_code=404, detail="Webhook não encontrado")
    db.delete(endpoint)
    db.commit()

@router.post("/webhooks/{webhook_id}/rotate", response_model=WebhookResponse)
def rotate_webhook(
    webhook_id: int,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    endpoint = db.get(WebhookEndpoint, webhook_id)
    if not endpoint:
        raise HTTPException(status_code=404, detail="Webhook não encontrado")
    endpoint.delivery_token = secrets.token_urlsafe(32)
    db.commit()
    return _response(endpoint)


@router.put("/webhooks/{webhook_id}/secret", response_model=WebhookResponse)
def save_secret(
    webhook_id: int,
    payload: WebhookSecret,
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    endpoint = db.get(WebhookEndpoint, webhook_id)
    if not endpoint:
        raise HTTPException(status_code=404, detail="Webhook não encontrado")
    if endpoint.platform not in SIGNED_PLATFORMS:
        raise HTTPException(status_code=400, detail="Esta plataforma não usa chave secreta")
    secret = (payload.secret or "").strip()
    # Quem copia da Zedy pode trazer o cabeçalho inteiro.
    if secret.lower().startswith("bearer "):
        secret = secret[7:].strip()
    if secret and (len(secret) < 8 or any(char.isspace() for char in secret)):
        raise HTTPException(status_code=400, detail="Essa chave parece incompleta. Copie de novo no checkout.")
    if secret and endpoint.signing_secret:
        raise HTTPException(status_code=409, detail="Remova a chave atual antes de adicionar outra.")
    endpoint.signing_secret = secret or None
    endpoint.signature_ok = None
    endpoint.signature_verified_at = None
    db.commit()
    return _response(endpoint)
