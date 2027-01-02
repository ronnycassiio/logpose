import os
import unittest
from datetime import datetime

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "x" * 40)

from api.sales.transactions import sales_series


class SalesSeriesTest(unittest.TestCase):
    def test_unit_follows_the_period_and_keeps_empty_intervals(self):
        rows = [(datetime(2027, 1, 2, 9, 10), 100), (datetime(2027, 1, 2, 9, 50), 50)]
        day = sales_series(rows, datetime(2027, 1, 2), datetime(2027, 1, 2, 12))
        self.assertEqual((day["series_unit"], len(day["series"])), ("hour", 13))
        self.assertEqual(day["series"][9], {"at": "2027-01-02T09:00:00", "revenue": 150.0, "sales": 2})
        week = sales_series(rows, datetime(2026, 12, 27), datetime(2027, 1, 2, 12))
        self.assertEqual((week["series_unit"], len(week["series"]), week["series"][-1]["revenue"]), ("day", 7, 150.0))
        year = sales_series(rows, datetime(2026, 1, 31), datetime(2027, 1, 2, 12))
        self.assertEqual((year["series_unit"], len(year["series"])), ("month", 13))
        self.assertEqual(sales_series([], None, None)["series"], [])
