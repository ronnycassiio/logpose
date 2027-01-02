from base64 import urlsafe_b64encode
from hashlib import sha256
from os import environ
from unittest import TestCase
from urllib.parse import parse_qs, urlsplit

environ.setdefault("DATABASE_URL", "sqlite://")
environ.setdefault("SECRET_KEY", "x" * 40)

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from api.auth.deps import get_current_user
from api.claude.oauth import discovery, router as oauth_router
from api.claude.server import router as mcp_router
import database.models  # noqa: F401
from database.core.connection import Base, get_db
from database.models.admin import Admin, UserRole
from database.models.claude_connection import ClaudeConnection
from api.dashboard.financial_rules import FinancialRule

CALLBACK = "https://claude.ai/api/mcp/auth_callback"
VERIFIER = "v" * 50
CHALLENGE = urlsafe_b64encode(sha256(VERIFIER.encode()).digest()).rstrip(b"=").decode()


class ClaudeMcpTest(TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        # O padrão de data é do PostgreSQL; aqui basta a função equivalente do SQLite.
        event.listen(engine, "before_cursor_execute", lambda _c, _cur, sql, args, _ctx, _many: (
            sql.replace("NOW() AT TIME ZONE 'America/Sao_Paulo'", "CURRENT_TIMESTAMP"), args), retval=True)
        Base.metadata.create_all(engine)
        self.db = sessionmaker(engine, expire_on_commit=False)()
        self.admin = Admin(name="Ronny", email="a@a.com", password_hash="x", role=UserRole.owner)
        self.db.add(self.admin)
        self.db.commit()
        app = FastAPI()
        app.include_router(discovery)
        app.include_router(oauth_router, prefix="/api")
        app.include_router(mcp_router, prefix="/api")
        app.dependency_overrides[get_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = lambda: self.admin
        self.http = TestClient(app, base_url="https://gpt.example")

    def tearDown(self):
        self.db.close()

    def connect(self, can_write=False, callback=CALLBACK, registered=None):
        client_id = self.http.post("/api/mcp/register", json={
            "client_name": "Claude", "redirect_uris": [registered or callback]}).json()["client_id"]
        answer = self.http.post("/api/mcp/authorize", json={
            "client_id": client_id, "redirect_uri": callback, "code_challenge": CHALLENGE, "code_challenge_method": "S256",
            "state": "s1", "resource": "https://gpt.example/api/mcp", "can_write": can_write, "approve": True})
        self.assertEqual(answer.status_code, 200, answer.text)
        query = parse_qs(urlsplit(answer.json()["redirect_to"]).query)
        self.assertEqual(query["state"], ["s1"])
        return client_id, query["code"][0]

    def exchange(self, client_id, code, **changes):
        return self.http.post("/api/mcp/token", data={
            "grant_type": "authorization_code", "client_id": client_id, "code": code, "redirect_uri": CALLBACK,
            "code_verifier": VERIFIER, **changes})

    def rpc(self, token, method, params=None):
        return self.http.post("/api/mcp", json={"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}},
                              headers={"Authorization": f"Bearer {token}"})

    def test_discovery_and_missing_login(self):
        answer = self.http.post("/api/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "initialize"})
        self.assertEqual(answer.status_code, 401)
        url = answer.headers["www-authenticate"].split('"')[1]
        resource = self.http.get(url).json()
        self.assertEqual(resource["resource"], "https://gpt.example/api/mcp")
        server = self.http.get(resource["authorization_servers"][0] + "/.well-known/oauth-authorization-server").json()
        self.assertEqual(server["code_challenge_methods_supported"], ["S256"])
        self.assertEqual(self.http.get("/api/mcp").status_code, 405)

    def test_only_claude_can_receive_codes(self):
        for uri in ("https://evil.example/cb", "https://claude.ai.evil.example/api/mcp/auth_callback",
                    "http://localhost:80@evil.example/callback"):
            self.assertEqual(self.http.post("/api/mcp/register", json={"redirect_uris": [uri]}).status_code, 400)
        self.connect(callback="http://localhost:5123/callback", registered="http://localhost/callback")

    def test_code_is_single_use_and_needs_pkce(self):
        client_id, code = self.connect()
        self.assertEqual(self.exchange(client_id, code, code_verifier="w" * 50).status_code, 400)
        self.assertEqual(self.exchange(client_id, code).status_code, 400)
        client_id, code = self.connect()
        self.assertEqual(self.exchange(client_id, code).status_code, 200)
        self.assertEqual(self.exchange(client_id, code).status_code, 400)

    def test_refresh_rotates(self):
        client_id, code = self.connect()
        first = self.exchange(client_id, code).json()
        body = {"grant_type": "refresh_token", "client_id": client_id, "refresh_token": first["refresh_token"]}
        second = self.http.post("/api/mcp/token", data=body)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(self.http.post("/api/mcp/token", data=body).status_code, 400)
        self.assertEqual(self.rpc(first["access_token"], "ping").status_code, 401)
        self.assertEqual(self.rpc(second.json()["access_token"], "ping").status_code, 200)

    def test_read_only_connection_cannot_write(self):
        token = self.exchange(*self.connect()).json()["access_token"]
        tools = self.rpc(token, "tools/list").json()["result"]["tools"]
        self.assertTrue(tools and all(tool["annotations"]["readOnlyHint"] for tool in tools))
        fee = {"name": "salvar_taxa", "arguments": {"name": "T", "basis": "gross", "type": "fixed", "value": 1, "method": "all"}}
        self.assertTrue(self.rpc(token, "tools/call", fee).json()["result"]["isError"])
        self.assertEqual(self.db.query(FinancialRule).count(), 0)

    def test_write_connection_and_lost_access(self):
        token = self.exchange(*self.connect(can_write=True)).json()["access_token"]
        fee = {"name": "salvar_taxa", "arguments": {"name": "T", "basis": "gross", "type": "fixed", "value": 1, "method": "all"}}
        result = self.rpc(token, "tools/call", fee).json()["result"]
        self.assertFalse(result["isError"], result)
        self.assertEqual(self.db.query(FinancialRule).count(), 1)
        for name in ("resumo_financeiro", "listar_campanhas", "listar_vendas", "resumo_recuperacao", "ver_taxas_e_custos",
                     "verificar_rastreamento"):
            result = self.rpc(token, "tools/call", {"name": name, "arguments": {}}).json()["result"]
            self.assertFalse(result["isError"], (name, result))
        bad = self.rpc(token, "tools/call", {"name": "listar_vendas", "arguments": {"periodo": "x"}}).json()["result"]
        self.assertTrue(bad["isError"])
        self.admin.role = UserRole.viewer
        self.db.commit()
        self.assertEqual(self.rpc(token, "ping").status_code, 401)

    def test_disconnect(self):
        token = self.exchange(*self.connect()).json()["access_token"]
        row = self.http.get("/api/mcp/connections").json()["connections"][0]
        self.assertEqual(self.http.delete(f"/api/mcp/connections/{row['id']}").status_code, 204)
        self.assertEqual(self.rpc(token, "ping").status_code, 401)
        self.assertEqual(self.db.query(ClaudeConnection).count(), 0)
