import hashlib
import logging
import os
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode, urlsplit

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from api.auth.deps import require_role
from api.facebook.accounts import GRAPH_API_BASE, GRAPH_API_VERSION
from database.core.connection import get_db
from database.models.admin import Admin, UserRole
from database.models.facebook_account import FacebookAccount, MetaOAuthAttempt, MetaProfile

router = APIRouter(prefix="/facebook/oauth", tags=["facebook"])
logger = logging.getLogger(__name__)
manage_meta = require_role(UserRole.owner, UserRole.admin)
CALLBACK_PATH = "/api/facebook/oauth/callback"
STATE_COOKIE = "trackr_meta_oauth"
STATE_SECONDS = 600


def _config():
    app_id = os.getenv("META_OAUTH_APP_ID", "")
    config_id = os.getenv("META_OAUTH_CONFIG_ID", "")
    app_secret = os.getenv("META_OAUTH_APP_SECRET", "")
    redirect_uri = os.getenv("META_OAUTH_REDIRECT_URI", "")
    url = urlsplit(redirect_uri)
    if (
        app_id.isascii() and app_id.isdecimal()
        and config_id.isascii() and config_id.isdecimal()
        and app_secret and url.scheme == "https"
        and url.hostname and not url.username and not url.password
        and url.path == CALLBACK_PATH and not url.query and not url.fragment
    ):
        return app_id, config_id, app_secret, redirect_uri
    return None


def _state_hash(state: str) -> str:
    return hashlib.sha256(state.encode()).hexdigest()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _return_to_panel(status: str, *, clear_cookie: bool = False) -> RedirectResponse:
    response = RedirectResponse(f"/facebook-ads?meta_login={status}", status_code=303)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    if clear_cookie:
        response.delete_cookie(STATE_COOKIE, path=CALLBACK_PATH, secure=True, httponly=True)
    return response


class MetaRequestError(Exception):
    pass


async def _graph(client: httpx.AsyncClient, edge: str, *, params=None, token=None) -> dict:
    try:
        response = await client.get(
            f"{GRAPH_API_BASE}/{edge}", params=params,
            headers={"Authorization": f"Bearer {token}"} if token else None,
        )
        data = response.json()
        if response.is_success and isinstance(data, dict) and "error" not in data:
            return data
        error = data.get("error", {}) if isinstance(data, dict) else {}
        logger.warning("Meta OAuth request failed: edge=%s status=%s code=%s subcode=%s",
                       edge, response.status_code,
                       error.get("code") if isinstance(error.get("code"), int) else None,
                       error.get("error_subcode") if isinstance(error.get("error_subcode"), int) else None)
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Meta OAuth request failed: edge=%s error_type=%s", edge, type(exc).__name__)
    raise MetaRequestError


async def _ad_accounts(token: str) -> dict[str, dict]:
    accounts = {}
    params = {"fields": "id,name,account_status,currency", "limit": "100"}
    seen_cursors = set()
    async with httpx.AsyncClient(timeout=15.0) as client:
        while True:
            page = await _graph(client, "me/adaccounts", params=params, token=token)
            for item in page.get("data", []):
                account_id = item.get("id", "")
                if account_id.startswith("act_") and account_id[4:].isascii() and account_id[4:].isdecimal():
                    accounts[account_id] = item
            paging = page.get("paging", {})
            if not paging.get("next"):
                return accounts
            cursor = paging.get("cursors", {}).get("after")
            if not cursor or cursor in seen_cursors:
                raise MetaRequestError
            seen_cursors.add(cursor)
            params["after"] = cursor


@router.get("/profiles")
def list_profiles(db: Session = Depends(get_db), _=Depends(manage_meta)):
    profiles = db.query(MetaProfile.id, MetaProfile.name, MetaProfile.expires_at).order_by(MetaProfile.name).all()
    return {
        "enabled": _config() is not None,
        "profiles": [
            {"id": profile.id, "name": profile.name, "expired": profile.expires_at <= _now()}
            for profile in profiles
        ],
    }


@router.post("/start")
def start(response: Response, db: Session = Depends(get_db), admin: Admin = Depends(manage_meta)):
    config = _config()
    if config is None:
        raise HTTPException(503, "O login da Meta ainda não está configurado")
    app_id, config_id, _, redirect_uri = config
    state = secrets.token_urlsafe(32)
    now = _now()
    db.execute(delete(MetaOAuthAttempt).where(MetaOAuthAttempt.expires_at <= now))
    db.add(MetaOAuthAttempt(
        state_hash=_state_hash(state), admin_id=admin.id, expires_at=now + timedelta(seconds=STATE_SECONDS),
    ))
    db.commit()
    response.set_cookie(STATE_COOKIE, state, max_age=STATE_SECONDS, secure=True, httponly=True,
                        samesite="lax", path=CALLBACK_PATH)
    response.headers["Cache-Control"] = "no-store"
    params = urlencode({
        "client_id": app_id, "config_id": config_id, "redirect_uri": redirect_uri,
        "state": state, "response_type": "code", "auth_type": "rerequest",
    })
    return {"url": f"https://www.facebook.com/{GRAPH_API_VERSION}/dialog/oauth?{params}"}


@router.get("/callback", include_in_schema=False)
async def callback(
    request: Request, state: str = "", code: str = "", db: Session = Depends(get_db),
):
    cookie = request.cookies.get(STATE_COOKIE, "")
    config = _config()
    if not config or not cookie or len(state) != 43 or not state.isascii() or not secrets.compare_digest(state, cookie):
        return _return_to_panel("invalid")

    admin_id = db.execute(
        delete(MetaOAuthAttempt)
        .where(MetaOAuthAttempt.state_hash == _state_hash(state), MetaOAuthAttempt.expires_at > _now())
        .returning(MetaOAuthAttempt.admin_id)
    ).scalar_one_or_none()
    db.commit()
    admin = db.get(Admin, admin_id) if admin_id is not None else None
    if not admin or admin.role not in (UserRole.owner, UserRole.admin):
        return _return_to_panel("invalid", clear_cookie=True)
    db.commit()
    if not code:
        return _return_to_panel("cancelled", clear_cookie=True)

    app_id, _, app_secret, redirect_uri = config
    stage = "code exchange"
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            initial = await _graph(client, "oauth/access_token", params={
                "client_id": app_id, "client_secret": app_secret, "redirect_uri": redirect_uri, "code": code,
            })
            stage = "long-lived token exchange"
            extended = await _graph(client, "oauth/access_token", params={
                "grant_type": "fb_exchange_token", "client_id": app_id, "client_secret": app_secret,
                "fb_exchange_token": initial["access_token"],
            })
            token = extended["access_token"]
            expires_at = _now() + timedelta(seconds=int(extended["expires_in"]))
            stage = "profile"
            identity = await _graph(client, "me", params={"fields": "id,name"}, token=token)
            stage = "permissions"
            permissions = await _graph(client, "me/permissions", token=token)
            if not any(item.get("permission") == "ads_read" and item.get("status") == "granted"
                       for item in permissions.get("data", [])):
                raise MetaRequestError
            profile_id = identity["id"]
            profile_name = identity["name"][:255]
        stage = "ad account discovery"
        linked = db.query(FacebookAccount.id).filter(FacebookAccount.meta_profile_id == profile_id).first()
        accessible = await _ad_accounts(token) if linked else {}
    except (MetaRequestError, KeyError, TypeError, ValueError, OverflowError) as exc:
        logger.warning("Meta OAuth callback failed: stage=%s error_type=%s", stage, type(exc).__name__)
        return _return_to_panel("failed", clear_cookie=True)

    values = {"name": profile_name, "access_token": token, "expires_at": expires_at}
    db.execute(insert(MetaProfile).values(id=profile_id, **values).on_conflict_do_update(
        index_elements=[MetaProfile.id], set_=values,
    ))
    db.execute(update(FacebookAccount).where(FacebookAccount.meta_profile_id == profile_id)
               .values(token_valid=False))
    if accessible:
        db.execute(update(FacebookAccount).where(
            FacebookAccount.meta_profile_id == profile_id, FacebookAccount.account_id.in_(accessible),
        ).values(access_token=token, token_valid=True))
    db.commit()
    return _return_to_panel("connected", clear_cookie=True)


async def _load_profile_accounts(profile_id: str, db: Session):
    profile = db.get(MetaProfile, profile_id)
    if not profile:
        raise HTTPException(404, "Perfil da Meta não encontrado")
    if profile.expires_at <= _now():
        raise HTTPException(409, "A autorização expirou. Conecte o perfil novamente.")
    try:
        return profile, await _ad_accounts(profile.access_token)
    except MetaRequestError:
        raise HTTPException(502, "Não foi possível listar as contas da Meta. Tente novamente ou reconecte o perfil.") from None


@router.get("/profiles/{profile_id}/accounts")
async def profile_accounts(profile_id: str, db: Session = Depends(get_db), _=Depends(manage_meta)):
    _, accessible = await _load_profile_accounts(profile_id, db)
    existing = dict(db.query(FacebookAccount.account_id, FacebookAccount.meta_profile_id)
                    .filter(FacebookAccount.account_id.in_(accessible)).all())
    return [{
        "id": account_id,
        "name": item.get("name") or account_id,
        "currency": item.get("currency"),
        "status": item.get("account_status"),
        "connected": account_id in existing,
        "from_profile": account_id in existing and existing[account_id] == profile_id,
    } for account_id, item in accessible.items()]


class AccountSelection(BaseModel):
    account_ids: list[str] = Field(min_length=1, max_length=500)


@router.post("/profiles/{profile_id}/accounts")
async def add_profile_accounts(
    profile_id: str, selection: AccountSelection, db: Session = Depends(get_db), _=Depends(manage_meta),
):
    profile, accessible = await _load_profile_accounts(profile_id, db)
    selected = set(selection.account_ids)
    active = {account_id for account_id, item in accessible.items() if item.get("account_status") == 1}
    if not selected.issubset(active):
        raise HTTPException(400, "A seleção inclui uma conta indisponível para este perfil")
    values = [{
        "label": (accessible[account_id].get("name") or account_id)[:255],
        "account_id": account_id, "access_token": profile.access_token,
        "meta_profile_id": profile_id, "token_valid": True,
    } for account_id in sorted(selected)]
    added = db.execute(insert(FacebookAccount).values(values).on_conflict_do_nothing(
        index_elements=[FacebookAccount.account_id],
    ).returning(FacebookAccount.id)).scalars().all()
    db.commit()
    return {"added": len(added)}
