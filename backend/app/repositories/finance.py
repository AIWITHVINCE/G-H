from dataclasses import dataclass
from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.expense import Expense
from app.models.sale import Sale
from app.models.walk_in_sale import WalkInSale

BUSINESS_TIMEZONE = ZoneInfo("Asia/Manila")


@dataclass(frozen=True)
class MonthlyFinancials:
    income: int
    walk_in_income: int
    expenses: int
    profit: int


@dataclass(frozen=True)
class DailyFinancials:
    date: date
    income: int
    expenses: int


def get_monthly_financials(session: Session, year: int, month: int) -> MonthlyFinancials:
    if not 1 <= month <= 12:
        raise ValueError("month must be between 1 and 12")
    start_date = date(year, month, 1)
    if month == 12:
        end_date = date(year + 1, 1, 1)
    else:
        end_date = date(year, month + 1, 1)
    start_at = datetime.combine(start_date, datetime.min.time(), BUSINESS_TIMEZONE).astimezone(UTC)
    end_at = datetime.combine(end_date, datetime.min.time(), BUSINESS_TIMEZONE).astimezone(UTC)

    online_income = session.scalar(
        select(func.coalesce(func.sum(Sale.amount + Sale.delivery_fee), 0)).where(
            Sale.received_at >= start_at,
            Sale.received_at < end_at,
        )
    )
    walk_in_income = session.scalar(
        select(func.coalesce(func.sum(WalkInSale.amount), 0)).where(
            WalkInSale.sold_at >= start_at,
            WalkInSale.sold_at < end_at,
            WalkInSale.voided_at.is_(None),
        )
    )
    expenses = session.scalar(
        select(func.coalesce(func.sum(Expense.amount), 0)).where(
            Expense.spent_on >= start_date,
            Expense.spent_on < end_date,
        )
    )
    total_walk_in_income = int(walk_in_income or 0)
    total_income = int(online_income or 0) + total_walk_in_income
    total_expenses = int(expenses or 0)
    return MonthlyFinancials(
        income=total_income,
        walk_in_income=total_walk_in_income,
        expenses=total_expenses,
        profit=total_income - total_expenses,
    )


def get_daily_financials(
    session: Session, start_date: date, end_date: date
) -> list[DailyFinancials]:
    if end_date < start_date:
        raise ValueError("end_date must not be before start_date")
    start_at = datetime.combine(start_date, datetime.min.time(), BUSINESS_TIMEZONE).astimezone(UTC)
    end_at = datetime.combine(
        date.fromordinal(end_date.toordinal() + 1),
        datetime.min.time(),
        BUSINESS_TIMEZONE,
    ).astimezone(UTC)
    daily_totals = {
        date.fromordinal(day): [0, 0]
        for day in range(start_date.toordinal(), end_date.toordinal() + 1)
    }

    sales = session.execute(
        select(Sale.received_at, Sale.amount, Sale.delivery_fee).where(
            Sale.received_at >= start_at,
            Sale.received_at < end_at,
        )
    )
    for received_at, amount, delivery_fee in sales:
        if received_at.tzinfo is None:
            received_at = received_at.replace(tzinfo=UTC)
        local_date = received_at.astimezone(BUSINESS_TIMEZONE).date()
        daily_totals[local_date][0] += amount + delivery_fee

    walk_in_sales = session.execute(
        select(WalkInSale.sold_at, WalkInSale.amount).where(
            WalkInSale.sold_at >= start_at,
            WalkInSale.sold_at < end_at,
            WalkInSale.voided_at.is_(None),
        )
    )
    for sold_at, amount in walk_in_sales:
        if sold_at.tzinfo is None:
            sold_at = sold_at.replace(tzinfo=UTC)
        local_date = sold_at.astimezone(BUSINESS_TIMEZONE).date()
        daily_totals[local_date][0] += amount

    expense_rows = session.execute(
        select(Expense.spent_on, func.sum(Expense.amount))
        .where(Expense.spent_on >= start_date, Expense.spent_on <= end_date)
        .group_by(Expense.spent_on)
    )
    for spent_on, amount in expense_rows:
        daily_totals[spent_on][1] = int(amount)

    return [
        DailyFinancials(date=day, income=values[0], expenses=values[1])
        for day, values in daily_totals.items()
    ]
