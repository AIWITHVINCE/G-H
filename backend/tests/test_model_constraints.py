from datetime import date

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.admin import Admin
from app.models.expense import Expense
from app.models.order import Order


def test_admin_table_enforces_single_admin(session: Session) -> None:
    session.add(Admin(id=2, email="second@example.com", password_hash="hashed"))

    with pytest.raises(IntegrityError):
        session.flush()


def test_order_rejects_nonpositive_quantity(session: Session) -> None:
    session.add(
        Order(
            tracking_code="WRS-BADQTY01",
            full_name="Test Customer",
            purok="Purok 1",
            quantity=0,
            unit_price=1000,
            delivery_fee=0,
            total=0,
            fulfillment="PICKUP",
            status="PLACED",
        )
    )

    with pytest.raises(IntegrityError):
        session.flush()


def test_expense_rejects_negative_amount(session: Session) -> None:
    session.add(
        Expense(
            category="Other",
            amount=-1,
            spent_on=date(2026, 7, 1),
            description="Invalid amount",
        )
    )

    with pytest.raises(IntegrityError):
        session.flush()


def test_expense_rejects_unknown_category(session: Session) -> None:
    session.add(
        Expense(
            category="Fuel",
            amount=100,
            spent_on=date(2026, 7, 1),
            description="Invalid category",
        )
    )

    with pytest.raises(IntegrityError):
        session.flush()
