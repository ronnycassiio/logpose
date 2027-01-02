import os
import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import patch

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "dashboard-test-secret-set-without-production-credentials")

from fastapi import FastAPI
from fastapi.testclient import TestClient

from api.campaigns.workspace import _active_in_period
from api.tracking import journey

TODAY, YESTERDAY = date(2027, 1, 2), date(2027, 1, 1)


def campaign(**values):
    base = dict(id="1", status="paused", spend=0, impressions=0, clicks=0, created_time=None)
    return SimpleNamespace(**{**base, **values})


class CampaignPeriodTests(unittest.TestCase):
    def check(self, item, day, changed=()):
        return _active_in_period(item, day, day, TODAY, set(changed))

    def test_paused_today_stays_today(self):
        self.assertTrue(self.check(campaign(spend=10), TODAY))
        self.assertTrue(self.check(campaign(), TODAY, {"1"}))

    def test_paused_yesterday_leaves_today_but_stays_in_yesterday(self):
        self.assertFalse(self.check(campaign(), TODAY))
        self.assertTrue(self.check(campaign(spend=10), YESTERDAY))
        self.assertTrue(self.check(campaign(), YESTERDAY, {"1"}))

    def test_active_campaign_is_current_but_not_backdated(self):
        self.assertTrue(self.check(campaign(status="active"), TODAY))
        self.assertFalse(self.check(campaign(status="active"), YESTERDAY))

    def test_archived_campaign_keeps_its_history(self):
        self.assertTrue(self.check(campaign(status="completed", spend=5), YESTERDAY))


class JourneyInputTests(unittest.TestCase):
    def setUp(self):
        journey._window.update(start=0.0, total=0, by_ip={})
        app = FastAPI()
        app.include_router(journey.router)
        self.client = TestClient(app)
        self.step = {"visitor": "a" * 32, "step": "page_view", "page": "loja.com/p"}

    def test_accepts_plain_text_beacon(self):
        import json
        with patch.object(journey, "_store") as store:
            response = self.client.post("/jornada", content=json.dumps(self.step), headers={"Content-Type": "text/plain"})
        self.assertEqual(response.status_code, 204)
        store.assert_called_once()

    def test_rejects_invalid_large_and_excessive(self):
        with patch.object(journey, "_store") as store:
            self.assertEqual(self.client.post("/jornada", content="x").status_code, 422)
            self.assertEqual(self.client.post("/jornada", json={**self.step, "visitor": "x"}).status_code, 422)
            self.assertEqual(self.client.post("/jornada", json={**self.step, "page": "a\x00b"}).status_code, 422)
            self.assertEqual(self.client.post("/jornada", content="x" * 9000).status_code, 413)
            store.assert_not_called()
            codes = {self.client.post("/jornada", json=self.step).status_code for _ in range(130)}
        self.assertEqual(codes, {204, 429})

    def test_summary_requires_login(self):
        self.assertIn(self.client.get("/jornada").status_code, (401, 403))


if __name__ == "__main__":
    unittest.main()
