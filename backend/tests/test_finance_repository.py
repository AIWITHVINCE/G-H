from datetime import UTC, date, datetime

from sqlalchemy.orm import Session

from app.models.expense import Expense
from app.models.order import Order
from app.models.sale import Sale
from app.models.walk_in_sale import WalkInSale
from app.repositories.finance import get_monthly_financials


def test_monthly_financials_use_sales_and_monthly_expenses(session: Session) -> None:
    session.add_all(
        [
            Order(
                tracking_code="WRS-ORDER01",
                full_name="Customer One",
                purok="Purok 1",
                quantity=2,
                unit_price=1000,
                delivery_fee=500,
                total=2500,
                fulfillment="DELIVERY",
                status="RECEIVED",
            ),
            Sale(
                order_id=11,
                quantity=2,
                amount=2000,
                delivery_fee=500,
                received_at=datetime(2026, 6, 30, 16, tzinfo=UTC),
            ),
            Sale(
                order_id=12,
                quantity=1,
                amount=1000,
                delivery_fee=0,
                received_at=datetime(2026, 7, 31, 16, tzinfo=UTC),
            ),
            Expense(
                category="Electricity",
                amount=700,
                spent_on=date(2026, 7, 1),
                description="July bill",
            ),
            Expense(
                category="Supplies",
                amount=300,
                spent_on=date(2026, 8, 1),
                description="August supplies",
            ),
        ]
    )
    session.flush()

    totals = get_monthly_financials(session, 2026, 7)

    assert totals.income == 2500
    assert totals.expenses == 700
    assert totals.profit == 1800


def test_monthly_financials_are_zero_without_records(session: Session) -> None:
    totals = get_monthly_financials(session, 2026, 2)

    assert (totals.income, totals.expenses, totals.profit) == (0, 0, 0)
    assert totals.walk_in_income == 0


def test_monthly_financials_include_active_walk_in_sales(session: Session) -> None:
    session.add_all(
        [
            WalkInSale(
                quantity=2,
                unit_price=1200,
                amount=2400,
                sold_at=datetime(2026, 7, 15, 2, tzinfo=UTC),
            ),
            WalkInSale(
                quantity=1,
                unit_price=1200,
                amount=1200,
                sold_at=datetime(2026, 7, 16, 2, tzinfo=UTC),
                voided_at=datetime(2026, 7, 16, 3, tzinfo=UTC),
                void_reason="Duplicate entry",
            ),
        ]
    )
    session.flush()

    totals = get_monthly_financials(session, 2026, 7)

    assert totals.income == 2400
    assert totals.walk_in_income == 2400
    assert totals.profit == 2400


def test_monthly_financials_reject_invalid_month(session: Session) -> None:
    try:
        get_monthly_financials(session, 2026, 13)
    except ValueError as error:
        assert str(error) == "month must be between 1 and 12"
    else:
        raise AssertionError("Expected invalid month to be rejected")
