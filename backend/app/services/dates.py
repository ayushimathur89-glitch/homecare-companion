from datetime import date
from typing import Optional

from dateutil.relativedelta import relativedelta


def add_months(d: date, months: int) -> date:
    return d + relativedelta(months=months)


def fmt(d: Optional[date]) -> str:
    return d.strftime("%d %b %Y") if d else "unknown date"


def months_between(a: date, b: date) -> int:
    rd = relativedelta(b, a)
    return rd.years * 12 + rd.months
