from datetime import date

from pydantic import BaseModel, ConfigDict

from app.schemas.expenses import ExpenseResponse
from app.schemas.orders import AdminOrderResponse
from app.schemas.walk_in_sales import WalkInSaleResponse


class FinancialTotalsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    income: int
    walk_in_income: int
    expenses: int
    profit: int


class DailyFinancialResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: date
    income: int
    expenses: int


class DashboardResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    today_orders: int
    active_orders_by_status: dict[str, int]
    monthly_totals: FinancialTotalsResponse
    latest_orders: list[AdminOrderResponse]
    latest_expenses: list[ExpenseResponse]
    latest_walk_in_sales: list[WalkInSaleResponse]
    income_vs_expenses: list[DailyFinancialResponse]
