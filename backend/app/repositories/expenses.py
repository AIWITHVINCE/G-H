from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.expense import Expense


def create_expense(session: Session, expense: Expense) -> Expense:
    session.add(expense)
    session.flush()
    return expense


def get_expense_by_id(session: Session, expense_id: int) -> Expense | None:
    return session.get(Expense, expense_id)


def list_expenses(
    session: Session, *, start_date: date | None = None, end_date: date | None = None
) -> list[Expense]:
    statement = select(Expense)
    if start_date is not None:
        statement = statement.where(Expense.spent_on >= start_date)
    if end_date is not None:
        statement = statement.where(Expense.spent_on <= end_date)
    return list(session.scalars(statement.order_by(Expense.spent_on.desc(), Expense.id.desc())))


def update_expense(
    session: Session,
    expense: Expense,
    *,
    category: str,
    amount: int,
    spent_on: date,
    description: str,
) -> Expense:
    expense.category = category
    expense.amount = amount
    expense.spent_on = spent_on
    expense.description = description
    session.flush()
    return expense


def delete_expense(session: Session, expense: Expense) -> None:
    session.delete(expense)
    session.flush()
