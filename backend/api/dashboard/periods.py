from datetime import date, datetime, time, timedelta

from fastapi import HTTPException


def dashboard_period(preset: str, start: date | None, end: date | None, today: date):
    """Return inclusive calendar dates in the report's timezone."""
    month_start = today.replace(day=1)
    if preset == "all":
        return None, None
    if preset == "custom":
        if start is None or end is None or start > end:
            raise HTTPException(422, "Informe a data inicial e a data final em ordem.")
        return start, end
    if preset == "last_month":
        last_day = month_start - timedelta(days=1)
        return last_day.replace(day=1), last_day
    if preset == "this_month":
        return month_start, today
    if preset == "yesterday":
        yesterday = today - timedelta(days=1)
        return yesterday, yesterday
    days = {"today": 1, "3d": 3, "7d": 7, "14d": 14, "30d": 30, "90d": 90}
    if preset not in days:
        raise HTTPException(422, "Período inválido.")
    return today - timedelta(days=days[preset] - 1), today


def datetime_bounds(start: date, end: date):
    return datetime.combine(start, time.min), datetime.combine(end, time.max)
