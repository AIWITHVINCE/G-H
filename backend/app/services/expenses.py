from datetime import date

from sqlalchemy.orm import Session

from app.models.expense import Expense
from app.repositories.expenses import (
    create_expense,
    delete_expense,
    get_expense_by_id,
    list_expenses,
    update_expense,
)
from app.schemas.expenses import ExpenseCreateRequest, ExpenseUpdateRequest
from app.services.errors import ServiceError


def create_admin_expense(session: Session, request: ExpenseCreateRequest) -> Expense:
    expense = Expense(
        category=request.category.value,
        amount=request.amount,
        spent_on=request.spent_on,
        description=request.description,
    )
    return create_expense(session, expense)


def get_admin_expenses(
    session: Session, start_date: date | None = None, end_date: date | None = None
) -> list[Expense]:
    return list_expenses(session, start_date=start_date, end_date=end_date)


def update_admin_expense(
    session: Session, expense_id: int, request: ExpenseUpdateRequest
) -> Expense:
    expense = get_expense_by_id(session, expense_id)
    if expense is None:
        raise ServiceError(404, "Expense not found.")
    changes = request.model_dump(exclude_unset=True, exclude_none=True)
    category_value = changes["category"].value if "category" in changes else expense.category
    update_expense(
        session,
        expense,
        category=category_value,
        amount=changes.get("amount", expense.amount),
        spent_on=changes.get("spent_on", expense.spent_on),
        description=changes.get("description", expense.description),
    )
    return expense


def delete_admin_expense(session: Session, expense_id: int) -> None:
    expense = get_expense_by_id(session, expense_id)
    if expense is None:
        raise ServiceError(404, "Expense not found.")
    delete_expense(session, expense)
