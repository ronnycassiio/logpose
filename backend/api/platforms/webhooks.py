import secrets
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from datetime import datetime

from database.core.connection import get_db
from database.models.webhook_endpoint import WebhookEndpoint, WebhookPlatform
from api.auth.deps import require_role
from database.models.admin import UserRole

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

    class Config:
        from_attributes = True


@router.get("/webhooks", response_model=list[WebhookResponse])
def list_webhooks(
    db: Session = Depends(get_db),
    _=Depends(require_role(UserRole.owner, UserRole.admin)),
):
    endpoints = db.query(WebhookEndpoint).order_by(WebhookEndpoint.id.desc()).all()
    return [
        WebhookResponse(
            id=ep.id,
            slug=ep.slug,
            delivery_token=ep.delivery_token,
            platform=ep.platform.value,
            name=ep.name,
            created_at=ep.created_at,
            last_event_at=ep.last_event_at,
            last_event_result=ep.last_event_result,
        )
        for ep in endpoints
    ]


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

    return WebhookResponse(
        id=endpoint.id,
        slug=endpoint.slug,
        delivery_token=endpoint.delivery_token,
        platform=endpoint.platform.value,
        name=endpoint.name,
        created_at=endpoint.created_at,
    )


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
    return WebhookResponse(
        id=endpoint.id,
        slug=endpoint.slug,
        delivery_token=endpoint.delivery_token,
        platform=endpoint.platform.value,
        name=endpoint.name,
        created_at=endpoint.created_at,
    )
