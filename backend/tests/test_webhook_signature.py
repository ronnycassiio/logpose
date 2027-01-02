import json
import os
import unittest
from base64 import b64encode
from hashlib import sha256
from hmac import new

from cryptography.fernet import Fernet

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "x" * 40)
os.environ.setdefault("CREDENTIAL_ENCRYPTION_KEY", Fernet.generate_key().decode())

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from api.auth.deps import get_current_user
from api.platforms.webhooks import router as platforms_router
from api.webhook.receive import router as receive_router
import database.models  # noqa: F401
from database.core.connection import Base, get_db
from database.models.admin import Admin, UserRole
from database.models.transaction import Transaction
from tests.test_store_webhooks import YAMPI, ZEDY

SECRET = "k" * 40


class WebhookSignatureTest(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        event.listen(engine, "before_cursor_execute", lambda _c, _cur, sql, args, _ctx, _many: (
            sql.replace("NOW() AT TIME ZONE 'America/Sao_Paulo'", "CURRENT_TIMESTAMP"), args), retval=True)
        Base.metadata.create_all(engine)
        self.db = sessionmaker(engine, expire_on_commit=False)()
        app = FastAPI()
        app.include_router(platforms_router)
        app.include_router(receive_router)
        app.dependency_overrides[get_db] = lambda: self.db
        app.dependency_overrides[get_current_user] = lambda: Admin(name="R", role=UserRole.owner)
        self.http = TestClient(app)

    def tearDown(self):
        self.db.close()

    def create(self, platform):
        row = self.http.post("/platforms/webhooks", json={"platform": platform, "name": "Loja"}).json()
        return row["id"], f"/webhook/{platform}/{row['slug']}/{row['delivery_token']}"

    def state(self):
        return self.http.get("/platforms/webhooks").json()[0]

    def sales(self):
        return self.db.query(Transaction).count()

    def test_yampi_signature(self):
        row, url = self.create("yampi")
        body = json.dumps(YAMPI, ensure_ascii=False).encode()
        good = {"X-Yampi-Hmac-SHA256": b64encode(new(SECRET.encode(), body, sha256).digest()).decode()}
        self.assertEqual(self.state()["signature"], "none")
        saved = self.http.put(f"/platforms/webhooks/{row}/secret", json={"secret": f" {SECRET} "})
        self.assertNotIn(SECRET, saved.text)
        self.assertEqual(saved.json()["signature"], "waiting")
        # A chave salva não é trocada por cima: primeiro remove, depois adiciona.
        self.assertEqual(self.http.put(f"/platforms/webhooks/{row}/secret", json={"secret": "z" * 40}).status_code, 409)
        # Chave errada antes da primeira conferência: avisa, mas não perde a venda.
        self.assertEqual(self.http.post(url, content=body, headers={"X-Yampi-Hmac-SHA256": "errada"}).status_code, 200)
        self.assertEqual((self.state()["signature"], self.sales()), ("mismatch", 1))
        self.assertEqual(self.http.post(url, content=body, headers=good).status_code, 200)
        self.assertEqual(self.state()["signature"], "ok")
        # Depois de conferida, entrega sem assinatura válida não entra.
        other = json.dumps({**YAMPI, "resource": {**YAMPI["resource"], "id": 999}}).encode()
        self.assertEqual(self.http.post(url, content=other, headers=good).status_code, 401)
        self.assertEqual(self.http.post(url, content=other).status_code, 401)
        self.assertEqual(self.sales(), 1)

    def test_zedy_token(self):
        row, url = self.create("zedy")
        self.http.put(f"/platforms/webhooks/{row}/secret", json={"secret": f"Bearer {SECRET}"})
        self.assertEqual(self.http.post(url, json=ZEDY, headers={"Authorization": f"Bearer {SECRET}"}).status_code, 200)
        self.assertEqual(self.state()["signature"], "ok")
        self.assertEqual(self.http.post(url, json=ZEDY, headers={"Authorization": "Bearer outro"}).status_code, 401)
        self.assertEqual(self.http.put(f"/platforms/webhooks/{row}/secret", json={"secret": None}).json()["signature"], "none")
        self.assertEqual(self.http.post(url, json=ZEDY).status_code, 200)

    def test_rename(self):
        row, url = self.create("yampi")
        self.assertEqual(self.http.patch(f"/platforms/webhooks/{row}", json={"name": " Yampi Checkout "}).json()["name"], "Yampi Checkout")
        self.assertEqual(self.http.patch(f"/platforms/webhooks/{row}", json={"name": "  "}).status_code, 400)
        self.assertEqual(self.http.post(url, json=YAMPI).status_code, 200)

    def test_invalid_key_and_platform(self):
        row, _ = self.create("yampi")
        self.assertEqual(self.http.put(f"/platforms/webhooks/{row}/secret", json={"secret": "curta"}).status_code, 400)
        row, _ = self.create("kiwify")
        self.assertEqual(self.http.put(f"/platforms/webhooks/{row}/secret", json={"secret": SECRET}).status_code, 400)
        self.assertIsNone(self.state()["signature"])
