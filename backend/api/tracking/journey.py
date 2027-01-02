"""Jornada do visitante: recebe os passos do script (público) e resume para o painel."""
from datetime import timedelta
import random
import time
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import case, delete, func
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from api.auth.deps import get_current_user
from api.campaigns.helpers import parse_utm_campaign
from database.core.connection import SessionLocal, get_db
from database.core.timezone import now_sp
from database.models.tracking_event import TrackingEvent
from integrations.webhook.utm_cleanup import clean_utm

router = APIRouter(prefix="/jornada", tags=["tracking"])

MAX_BODY_BYTES = 8 * 1024
RETENTION_DAYS = 90
SUMMARY_DAYS = 7
MAX_JOURNEYS = 30
MAX_STEPS = 30
WINDOW_SECONDS = 60
MAX_PER_IP = 120
MAX_TOTAL = 3000

_window = {"start": 0.0, "total": 0, "by_ip": {}}


class StepInput(BaseModel):
    visitor: str = Field(pattern=r"^[a-f0-9]{32}$")
    step: Literal["page_view", "checkout"]
    page: str = Field(min_length=1, max_length=500)
    target: str | None = Field(None, max_length=500)
    referrer: str | None = Field(None, max_length=255)
    utm_source: str | None = Field(None, max_length=500)
    utm_medium: str | None = Field(None, max_length=500)
    utm_campaign: str | None = Field(None, max_length=500)
    utm_content: str | None = Field(None, max_length=500)
    utm_term: str | None = Field(None, max_length=500)


def _allowed(ip: str) -> bool:
    """Limite por minuto: a rota é pública e não pode encher o banco."""
    now = time.monotonic()
    if now - _window["start"] >= WINDOW_SECONDS:
        _window.update(start=now, total=0, by_ip={})
    used = _window["by_ip"].get(ip, 0)
    if used >= MAX_PER_IP or _window["total"] >= MAX_TOTAL:
        return False
    _window["by_ip"][ip] = used + 1
    _window["total"] += 1
    return True


def _store(step: StepInput) -> None:
    values = {key: clean_utm(value) if key.startswith("utm_") else value
              for key, value in step.model_dump(exclude={"visitor"}).items()}
    with SessionLocal() as db:
        db.add(TrackingEvent(visitor_id=step.visitor, **values))
        if random.random() < 0.002:
            db.execute(delete(TrackingEvent).where(
                TrackingEvent.created_at < now_sp() - timedelta(days=RETENTION_DAYS)))
        db.commit()


@router.post("", status_code=204)
async def record_step(request: Request):
    if not _allowed(request.client.host if request.client else ""):
        raise HTTPException(429, "Muitos registros. Tente novamente em instantes.")
    body = bytearray()
    async for chunk in request.stream():
        if len(body) + len(chunk) > MAX_BODY_BYTES:
            raise HTTPException(413, "Registro muito grande.")
        body.extend(chunk)
    # Postgres não aceita o caractere nulo em texto.
    if b"\\u0000" in body or b"\x00" in body:
        raise HTTPException(422, "Registro inválido.")
    try:
        step = StepInput.model_validate_json(bytes(body))
    except ValidationError:
        raise HTTPException(422, "Registro inválido.") from None
    await run_in_threadpool(_store, step)
    return Response(status_code=204)


@router.get("")
def journey_summary(db: Session = Depends(get_db), _=Depends(get_current_user)):
    since = now_sp() - timedelta(days=SUMMARY_DAYS)
    recent = db.query(TrackingEvent).filter(TrackingEvent.created_at >= since)
    visitors, checkouts = recent.with_entities(
        func.count(TrackingEvent.visitor_id.distinct()),
        func.count(case((TrackingEvent.step == "checkout", TrackingEvent.visitor_id)).distinct()),
    ).one()
    last = func.max(TrackingEvent.id)
    latest = [row[0] for row in recent.with_entities(TrackingEvent.visitor_id).group_by(
        TrackingEvent.visitor_id).order_by(last.desc()).limit(MAX_JOURNEYS).all()]

    journeys = []
    for visitor in latest:
        events = recent.filter(TrackingEvent.visitor_id == visitor).order_by(
            TrackingEvent.id.desc()).limit(MAX_STEPS).all()[::-1]
        origin = next((event for event in reversed(events) if event.utm_source or event.utm_campaign), events[-1])
        journeys.append({
            "visitor": visitor[:8],
            "source": origin.utm_source or next((e.referrer for e in events if e.referrer), None),
            "campaign": parse_utm_campaign(origin.utm_campaign)[0],
            "adset": parse_utm_campaign(origin.utm_medium)[0],
            "ad": parse_utm_campaign(origin.utm_content)[0],
            "reached_checkout": any(event.step == "checkout" for event in events),
            "last_at": events[-1].created_at.isoformat(),
            "steps": [{"step": e.step, "page": e.target if e.step == "checkout" and e.target else e.page,
                       "at": e.created_at.isoformat()} for e in events],
        })
    last_event = db.query(func.max(TrackingEvent.created_at)).scalar()
    return {
        "days": SUMMARY_DAYS, "visitors": visitors, "checkouts": checkouts,
        "last_event_at": last_event.isoformat() if last_event else None, "journeys": journeys,
    }
