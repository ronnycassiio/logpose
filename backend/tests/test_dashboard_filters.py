import asyncio
import os
import unittest
from datetime import date
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "dashboard-test-secret-set-without-production-credentials")

from fastapi import HTTPException
from sqlalchemy import create_engine, text
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Session

from api.dashboard.aggregations import _checkout_counts, _daily_revenue, _payment_approval, _sales_by_source, _sales_by_payment, _sales_by_product, traffic_source
from api.campaigns.workspace import _occurred_on
from api.dashboard.kpis import calc_kpis
from api.dashboard.costs import summarize_costs
from api.dashboard.meta_data import _account_report, fetch_dashboard_meta
from api.dashboard.overview import _filter_campaigns, _selected_accounts, dashboard_summary_context
from api.dashboard.periods import dashboard_period
from database.models.transaction import Transaction
from integrations.payment_method import normalize_payment_method
from integrations.meta_ads.schemas import CampaignInsights


class DashboardFilterTests(unittest.TestCase):
    def test_campaign_activity_uses_sao_paulo_calendar_day(self):
        self.assertTrue(_occurred_on("2026-01-03T02:59:59+0000", date(2026, 1, 2)))
        self.assertFalse(_occurred_on("2026-01-03T03:00:00+0000", date(2026, 1, 2)))
        self.assertFalse(_occurred_on("2026-01-03T00:00:00", date(2026, 1, 2)))

    def test_calendar_presets(self):
        today = date(2024, 3, 1)
        self.assertEqual(dashboard_period("today", None, None, today), (today, today))
        self.assertEqual(dashboard_period("yesterday", None, None, today), (date(2024, 2, 29),) * 2)
        self.assertEqual(dashboard_period("7d", None, None, today), (date(2024, 2, 24), today))
        self.assertEqual(dashboard_period("this_month", None, None, today), (today, today))
        self.assertEqual(dashboard_period("last_month", None, None, today), (date(2024, 2, 1), date(2024, 2, 29)))
        self.assertEqual(dashboard_period("all", None, None, today), (None, None))
        with self.assertRaises(HTTPException):
            dashboard_period("custom", today, date(2024, 1, 1), today)

    def test_account_selection_and_utm_campaign_scope(self):
        self.assertIsNone(_selected_accounts(None))
        self.assertEqual(_selected_accounts("none"), [])
        self.assertEqual(_selected_accounts("2,1,2"), [1, 2])
        with self.assertRaises(HTTPException):
            _selected_accounts("1,invalid")

        engine = create_engine("sqlite://")
        with Session(engine) as db:
            filtered = _filter_campaigns(db.query(Transaction.id), ["2"])
            sql = str(filtered.statement.compile(dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}))
            self.assertIn("regexp_replace(transactions.utm_campaign, '^.*[|]', '')", sql)
            self.assertIn("IN ('2')", sql)

    def test_merge_daily_spend_including_day_without_orders(self):
        with Session(create_engine("sqlite://")) as db:
            db.execute(text("CREATE TABLE transactions (id INTEGER, created_at DATETIME, status TEXT, amount FLOAT)"))
            db.execute(text("INSERT INTO transactions VALUES (1, '2026-01-01', 'APPROVED', 50), (2, '2026-01-01', 'CHARGEBACK', 20)"))
            base = db.query(Transaction)
            rows = _daily_revenue(base, {"2026-01-01": 12, "2026-01-02": 25})
            self.assertEqual([row["profit"] for row in rows], [38, -25])
            self.assertEqual(calc_kpis(base, None)["chargeback_amount"], 20)

    def test_checkout_counts_each_order_once_and_excludes_trials(self):
        with Session(create_engine("sqlite://")) as db:
            db.execute(text("CREATE TABLE transactions (id INTEGER, status TEXT)"))
            db.execute(text("""INSERT INTO transactions VALUES
                (1, 'PENDING'), (2, 'APPROVED'), (3, 'REFUNDED'), (4, 'CHARGEBACK'), (5, 'TRIAL')"""))
            self.assertEqual(_checkout_counts(db.query(Transaction)), {"orders_started": 4, "orders_approved": 1})

    def test_approved_sales_apply_product_cost(self):
        with Session(create_engine("sqlite://")) as db:
            db.execute(text("""CREATE TABLE transactions (
                id INT, status TEXT, platform TEXT, product_id INT, amount NUMERIC, utm_source TEXT)"""))
            db.execute(text("CREATE TABLE dashboard_product_costs (product_id INT, amount NUMERIC)"))
            db.execute(text("CREATE TABLE dashboard_checkout_costs (platform TEXT, rate NUMERIC, fixed NUMERIC)"))
            db.execute(text("INSERT INTO dashboard_product_costs VALUES (2, 30)"))
            db.execute(text("INSERT INTO dashboard_checkout_costs VALUES ('kiwify', 5, 1)"))
            db.execute(text("""INSERT INTO transactions VALUES
                (1, 'APPROVED', 'KIWIFY', 2, 100, 'FB'),
                (2, 'APPROVED', 'API', 2, 120, ' Facebook '),
                (3, 'APPROVED', 'API', 3, 70, NULL),
                (4, 'REFUNDED', 'KIWIFY', 2, 400, 'bio')
            """))
            db.execute(text("ALTER TABLE transactions ADD COLUMN utm_medium TEXT"))
            base = db.query(Transaction)
            self.assertEqual(summarize_costs(base), {
                "product_cost": 60.0, "orders_without_product_cost": 1,
            })
            self.assertEqual(_sales_by_source(base), [
                {"name": "Meta Ads", "sales": 2, "revenue": 220.0},
                {"name": "Sem UTM", "sales": 1, "revenue": 70.0},
            ])

    def test_payment_and_product_breakdowns_only_count_approved_sales(self):
        with Session(create_engine("sqlite://")) as db:
            db.execute(text("CREATE TABLE transactions (id INT, status TEXT, payment_method TEXT, product_name TEXT, amount NUMERIC)"))
            db.execute(text("""INSERT INTO transactions VALUES
                (1, 'APPROVED', 'pix', 'Cinta P', 100),
                (2, 'APPROVED', 'card', 'Cinta M', 120),
                (3, 'APPROVED', NULL, 'Cinta P', 100),
                (4, 'REFUNDED', 'boleto', 'Cinta M', 120)
            """))
            base = db.query(Transaction)
            self.assertEqual(dict((row["method"], row["sales"]) for row in _sales_by_payment(base)),
                             {"pix": 1, "card": 1, "boleto": 0, "other": 0, "unknown": 1})
            self.assertEqual(_sales_by_product(base)[0], {"name": "Cinta P", "sales": 2, "revenue": 200.0})
        self.assertEqual(normalize_payment_method("Cartão de crédito"), "card")
        self.assertEqual(normalize_payment_method(" PIX "), "pix")
        self.assertEqual(normalize_payment_method("PayPal"), "other")
        self.assertIsNone(normalize_payment_method(None))

    def test_approval_refunds_and_unfiltered_summary_context(self):
        with Session(create_engine("sqlite://")) as db:
            db.execute(text("CREATE TABLE transactions (id INT, status TEXT, payment_method TEXT, utm_source TEXT, amount NUMERIC, gross_amount NUMERIC)"))
            db.execute(text("""INSERT INTO transactions VALUES
                (1, 'APPROVED', 'pix', 'facebook', 100, 110),
                (2, 'PENDING', 'pix', ' FB ', 120, NULL),
                (3, 'REFUNDED', 'pix', 'FB', 90, NULL),
                (4, 'CHARGEBACK', 'pix', 'FB', 70, NULL),
                (5, 'TRIAL', 'boleto', 'bio', 110, NULL),
                (6, 'APPROVED', NULL, 'bio', 200, NULL)
            """))
            db.execute(text("ALTER TABLE transactions ADD COLUMN utm_medium TEXT"))
            base = db.query(Transaction).filter(traffic_source() == "Meta Ads")
            approval = {row["method"]: (row["approved"], row["total"]) for row in _payment_approval(base)}
            self.assertEqual(approval, {"card": (0, 0), "pix": (3, 4), "boleto": (0, 0)})
            self.assertEqual(calc_kpis(base, None)["refund_rate"], 33.33)
            self.assertEqual(dashboard_summary_context(db), {"lifetime_revenue": 310, "traffic_sources": ["Bio", "Meta Ads"]})

    def test_maximum_queries_full_period_and_collects_catalog(self):
        client = MagicMock(account_id="act_1")
        client.close = AsyncMock()
        client._get_all_pages = AsyncMock(side_effect=[
            [{"date_start": "2026-01-01", "spend": "25", "account_currency": "BRL"}],
            [{"campaign_id": "12", "campaign_name": "Active", "spend": "25"}],
            [{"id": "12", "name": "Active"}, {"id": "13", "name": "Attribution only"}],
        ])
        with patch("api.dashboard.meta_data.MetaAdsClient", return_value=client):
            daily, campaigns = asyncio.run(_account_report("fixture", "fixture-act-test", None, None, True))
        self.assertEqual(daily[0]["spend"], "25")
        self.assertEqual([(campaign.id, campaign.spend) for campaign in campaigns], [("12", 25), ("13", 0)])
        self.assertEqual(client._get_all_pages.call_args_list[0].args[1]["date_preset"], "maximum")
        self.assertNotIn("time_range", client._get_all_pages.call_args_list[1].args[1])
        client.close.assert_awaited_once()

    def test_combines_selected_accounts_without_replacing_spend(self):
        db = MagicMock()
        db.query().filter().order_by().all.return_value = [
            SimpleNamespace(id=1, token_valid=True, access_token="fixture", account_id="act_1"),
            SimpleNamespace(id=2, token_valid=True, access_token="fixture", account_id="act_2"),
        ]
        with patch("api.dashboard.meta_data._account_report", new=AsyncMock(side_effect=[
            ([{"date_start": "2026-01-01", "spend": "30", "account_currency": "BRL", "inline_link_clicks": "10", "actions": [{"action_type": "landing_page_view", "value": "7"}, {"action_type": "omni_initiated_checkout", "value": "3"}, {"action_type": "omni_add_to_cart", "value": "4"}, {"action_type": "offsite_conversion.fb_pixel_add_to_cart", "value": "4"}]}], [CampaignInsights(id="12", name="A", status="")]),
            ([{"date_start": "2026-01-01", "spend": "10", "account_currency": "BRL", "inline_link_clicks": "5"}], [CampaignInsights(id="13", name="B", status="")]),
        ])):
            tax = SimpleNamespace(id=1, data={"scope": "accounts", "account_ids": [1], "rate": "10"})
            summary, campaigns, daily, inactive = asyncio.run(fetch_dashboard_meta(db, None, None, [1, 2], [tax]))
        self.assertEqual((summary.spend, summary.clicks, daily, inactive), (40, 15, {"2026-01-01": 40}, 0))
        self.assertEqual(summary.meta_tax, 3.0)
        self.assertEqual({campaign.id for campaign in campaigns}, {"12", "13"})
        self.assertEqual((summary.landing_page_views, summary.initiate_checkout, summary.add_to_cart), (7, 3, 4))
