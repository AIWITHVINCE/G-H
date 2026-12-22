from dataclasses import dataclass
from datetime import UTC, date, datetime, time

from sqlalchemy.orm import Session

from app.models.expense import Expense
from app.models.order import Order
from app.models.walk_in_sale import WalkInSale
from app.repositories.dashboard import get_active_order_counts, get_today_order_count
from app.repositories.expenses import list_expenses
from app.repositories.finance import (
    BUSINESS_TIMEZONE,
    DailyFinancials,
    MonthlyFinancials,
    get_daily_financials,
    get_monthly_financials,
)
from app.repositories.orders import list_orders
from app.services.walk_in_sales import get_latest_walk_in_sales


@dataclass(frozen=True)
class AdminDashboard:
    today_orders: int
    active_orders_by_status: dict[str, int]
    monthly_totals: MonthlyFinancials
    latest_orders: list[Order]
    latest_expenses: list[Expense]
    latest_walk_in_sales: list[WalkInSale]
    income_vs_expenses: list[DailyFinancials]


def get_admin_dashboard(session: Session) -> AdminDashboard:
    today = datetime.now(BUSINESS_TIMEZONE).date()
    start_today = datetime.combine(today, time.min, BUSINESS_TIMEZONE)
    start_tomorrow = datetime.combine(
        date.fromordinal(today.toordinal() + 1), time.min, BUSINESS_TIMEZONE
    )
    local_now = datetime.now(BUSINESS_TIMEZONE)
    monthly_totals = get_monthly_financials(session, local_now.year, local_now.month)
    first_of_month = date(local_now.year, local_now.month, 1)

    return AdminDashboard(
        today_orders=get_today_order_count(
            session,
            start_today.astimezone(UTC),
            start_tomorrow.astimezone(UTC),
        ),
        active_orders_by_status=get_active_order_counts(session),
        monthly_totals=monthly_totals,
        latest_orders=list_orders(session)[:5],
        latest_expenses=list_expenses(session)[:5],
        latest_walk_in_sales=get_latest_walk_in_sales(session),
        income_vs_expenses=get_daily_financials(session, first_of_month, today),
    )
