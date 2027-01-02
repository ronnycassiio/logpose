"""Login do Claude na GPTracking (OAuth 2.1 com PKCE e registro dinâmico).

Requisitos: https://claude.com/docs/connectors/building/authentication
"""
from base64 import urlsafe_b64encode
from datetime import timedelta
from hashlib import sha256
from hmac import compare_digest
import re
import secrets
from urllib.parse import urlencode, urlsplit

from fastapi import APIRouter, Depends, Form, HTTPException, Request
from fastapi.responses import JSONResponse
import jwt
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from api.auth.deps import require_role
from api.auth.token import ALGORITHM, SECRET_KEY
from database.core.connection import get_db
from database.core.timezone import now_sp
from database.models.admin import Admin, UserRole
from database.models.claude_connection import ClaudeConnection

MCP_PATH = "/api/mcp"
CLAUDE_CALLBACKS = {"https://claude.ai/api/mcp/auth_callback", "https://claude.com/api/mcp/auth_callback"}
LOOPBACK = re.compile(r"http://(localhost|127\.0\.0\.1)(:\d{1,5})?/callback")
CODE_TTL = timedelta(minutes=5)
ACCESS_TTL = timedelta(hours=1)
REFRESH_TTL = timedelta(days=60)
CLIENT_AUDIENCE = "claude-client"

discovery = APIRouter(tags=["claude"])
router = APIRouter(prefix="/mcp", tags=["claude"])
can_manage = require_role(UserRole.owner, UserRole.admin)


def digest(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def origin(request: Request) -> str:
    return str(request.base_url).rstrip("/")


def _allowed_redirect(uri: str) -> bool:
    """Só o Claude recebe códigos: o endereço oficial ou o Claude Code na própria máquina."""
    return uri in CLAUDE_CALLBACKS or bool(LOOPBACK.fullmatch(uri))


def _same_redirect(registered: str, used: str) -> bool:
    """No Claude Code a porta muda a cada conexão (RFC 8252)."""
    first, second = LOOPBACK.fullmatch(registered), LOOPBACK.fullmatch(used)
    return registered == used or bool(first and second and first[1] == second[1])


@discovery.get("/.well-known/oauth-protected-resource")
@discovery.get("/.well-known/oauth-protected-resource" + MCP_PATH)
def protected_resource(request: Request):
    base = origin(request)
    return {"resource": base + MCP_PATH, "authorization_servers": [base], "bearer_methods_supported": ["header"],
            "resource_name": "GPTracking"}


@discovery.get("/.well-known/oauth-authorization-server")
def authorization_server(request: Request):
    base = origin(request)
    return {
        "issuer": base,
        "authorization_endpoint": base + "/claude/autorizar",
        "token_endpoint": base + MCP_PATH + "/token",
        "registration_endpoint": base + MCP_PATH + "/register",
        "response_types_supported": ["code"],
        "grant_types_supported": ["authorization_code", "refresh_token"],
        "code_challenge_methods_supported": ["S256"],
        "token_endpoint_auth_methods_supported": ["none"],
    }


class ClientRegistration(BaseModel):
    redirect_uris: list[str] = Field(min_length=1, max_length=5)
    client_name: str = Field("Claude", max_length=120)


@router.post("/register", status_code=201)
def register_client(body: ClientRegistration):
    """O cadastro cabe no próprio client_id assinado, então registros repetidos não enchem o banco."""
    if not all(_allowed_redirect(uri) for uri in body.redirect_uris):
        return JSONResponse({"error": "invalid_redirect_uri"}, status_code=400)
    name = re.sub(r"[^\w .()-]", "", body.client_name).strip()[:60] or "Claude"
    client_id = jwt.encode({"aud": CLIENT_AUDIENCE, "uris": body.redirect_uris, "name": name}, SECRET_KEY, algorithm=ALGORITHM)
    return {"client_id": client_id, "client_name": name, "redirect_uris": body.redirect_uris,
            "token_endpoint_auth_method": "none", "grant_types": ["authorization_code", "refresh_token"],
            "response_types": ["code"]}


def _client(client_id: str) -> dict | None:
    try:
        return jwt.decode(client_id, SECRET_KEY, algorithms=[ALGORITHM], audience=CLIENT_AUDIENCE)
    except jwt.InvalidTokenError:
        return None


class Authorization(BaseModel):
    client_id: str = Field(max_length=4000)
    redirect_uri: str = Field(max_length=500)
    code_challenge: str = Field(pattern=r"^[A-Za-z0-9_-]{43,128}$")
    code_challenge_method: str
    response_type: str = "code"
    state: str | None = Field(None, max_length=4000)
    resource: str | None = Field(None, max_length=500)
    can_write: bool = False
    approve: bool = False


@router.post("/authorize")
def authorize(body: Authorization, request: Request, db: Session = Depends(get_db), admin: Admin = Depends(can_manage)):
    """Sem ``approve`` só confere o pedido para a tela de permissão; com ele, emite o código."""
    client = _client(body.client_id)
    if not client or not _allowed_redirect(body.redirect_uri) or not any(
            _same_redirect(uri, body.redirect_uri) for uri in client["uris"]):
        raise HTTPException(400, "Este pedido de conexão não veio do Claude. Volte ao Claude e conecte de novo.")
    if body.response_type != "code" or body.code_challenge_method != "S256":
        raise HTTPException(400, "Pedido de conexão incompleto. Volte ao Claude e conecte de novo.")
    if body.resource and body.resource.rstrip("/") != origin(request) + MCP_PATH:
        raise HTTPException(400, "O endereço informado no Claude não é o desta GPTracking.")
    if not body.approve:
        return {"client_name": client["name"], "host": urlsplit(body.redirect_uri).hostname}

    code = secrets.token_urlsafe(32)
    db.add(ClaudeConnection(
        admin_id=admin.id, client_name=client["name"], can_write=body.can_write, redirect_uri=body.redirect_uri,
        client_id_hash=digest(body.client_id), code_hash=digest(code), code_challenge=body.code_challenge,
        code_expires_at=now_sp() + CODE_TTL,
    ))
    db.commit()
    query = {"code": code, **({"state": body.state} if body.state else {})}
    return {"redirect_to": body.redirect_uri + "?" + urlencode(query)}


def _issue(db: Session, connection: ClaudeConnection) -> JSONResponse:
    access, refresh = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    connection.access_hash, connection.access_expires_at = digest(access), now_sp() + ACCESS_TTL
    connection.refresh_hash, connection.refresh_expires_at = digest(refresh), now_sp() + REFRESH_TTL
    db.commit()
    return JSONResponse({"access_token": access, "token_type": "Bearer", "refresh_token": refresh,
                         "expires_in": int(ACCESS_TTL.total_seconds())}, headers={"Cache-Control": "no-store"})


def _token_error(code: str) -> JSONResponse:
    return JSONResponse({"error": code}, status_code=400, headers={"Cache-Control": "no-store"})


@router.post("/token")
def token(
    grant_type: str = Form(), client_id: str = Form(""), code: str = Form(""), redirect_uri: str = Form(""),
    code_verifier: str = Form(""), refresh_token: str = Form(""), db: Session = Depends(get_db),
):
    query = db.query(ClaudeConnection).with_for_update()
    if grant_type == "authorization_code":
        connection = query.filter(ClaudeConnection.code_hash == digest(code)).first()
        if not connection:
            return _token_error("invalid_grant")
        challenge = urlsafe_b64encode(sha256(code_verifier.encode()).digest()).rstrip(b"=").decode()
        valid = (connection.code_expires_at > now_sp() and connection.redirect_uri == redirect_uri
                 and compare_digest(connection.client_id_hash, digest(client_id))
                 and compare_digest(connection.code_challenge, challenge))
        if not valid:
            # Um código só pode ser tentado uma vez.
            db.delete(connection)
            db.commit()
            return _token_error("invalid_grant")
        connection.code_hash = connection.code_challenge = connection.code_expires_at = None
        return _issue(db, connection)
    if grant_type == "refresh_token":
        connection = query.filter(ClaudeConnection.refresh_hash == digest(refresh_token)).first()
        if not connection or connection.refresh_expires_at <= now_sp() or not compare_digest(
                connection.client_id_hash, digest(client_id)):
            return _token_error("invalid_grant")
        return _issue(db, connection)
    return _token_error("unsupported_grant_type")


@router.get("/connections")
def connections(request: Request, db: Session = Depends(get_db), _=Depends(can_manage)):
    rows = db.query(ClaudeConnection, Admin.name).join(Admin, Admin.id == ClaudeConnection.admin_id).filter(
        ClaudeConnection.access_hash.isnot(None)).order_by(ClaudeConnection.id.desc()).all()
    return {"url": origin(request) + MCP_PATH, "connections": [
        {"id": row.id, "client_name": row.client_name, "user": name, "can_write": row.can_write,
         "created_at": row.created_at.isoformat(), "last_used_at": row.last_used_at.isoformat() if row.last_used_at else None}
        for row, name in rows]}


@router.delete("/connections/{connection_id}", status_code=204)
def disconnect(connection_id: int, db: Session = Depends(get_db), _=Depends(can_manage)):
    if not db.query(ClaudeConnection).filter_by(id=connection_id).delete():
        raise HTTPException(404, "Conexão não encontrada.")
    db.commit()
