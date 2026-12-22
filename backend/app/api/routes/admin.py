from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.dependencies import DatabaseSession, get_current_admin
from app.models.expense import Expense
from app.models.order import Order
from app.models.walk_in_sale import WalkInSale
from app.schemas.common import Fulfillment, OrderStatus
from app.schemas.dashboard import DashboardResponse
from app.schemas.expenses import (
    ExpenseCreateRequest,
    ExpenseResponse,
    ExpenseUpdateRequest,
)
from app.schemas.orders import AdminOrderResponse, UpdateOrderRequest
from app.schemas.settings import SettingsResponse, UpdateSettingsRequest
from app.schemas.walk_in_sales import (
    WalkInSaleCreateRequest,
    WalkInSaleResponse,
    WalkInSaleVoidRequest,
)
from app.services.dashboard import get_admin_dashboard
from app.services.expenses import (
    create_admin_expense,
    delete_admin_expense,
    get_admin_expenses,
    update_admin_expense,
)
from app.services.months import get_month_date_range, parse_month
from app.services.orders import (
    archive_admin_order,
    get_admin_orders,
    restore_admin_order,
    update_admin_order,
)
from app.services.settings import get_admin_settings, update_admin_settings
from app.services.walk_in_sales import (
    create_admin_walk_in_sale,
    get_admin_walk_in_sales,
    void_admin_walk_in_sale,
)

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(get_current_admin)],
)
MONTH_PATTERN = r"^\d{4}-(0[1-9]|1[0-2])$"


@router.get("/dashboard", response_model=DashboardResponse)
def read_dashboard(session: DatabaseSession) -> DashboardResponse:
    return DashboardResponse.model_validate(get_admin_dashboard(session), from_attributes=True)


@router.get("/orders", response_model=list[AdminOrderResponse])
def read_orders(
    session: DatabaseSession,
    status_filter: Annotated[OrderStatus | None, Query(alias="status")] = None,
    purok: Annotated[str | None, Query(max_length=120)] = None,
    fulfillment: Fulfillment | None = None,
    search: Annotated[str | None, Query(max_length=120)] = None,
    archived: bool = False,
) -> list[Order]:
    return get_admin_orders(
        session,
        status=status_filter,
        purok=purok,
        fulfillment=fulfillment,
        search=search,
        archived=archived,
    )


@router.patch("/orders/{order_id}", response_model=AdminOrderResponse)
def patch_order(
    order_id: int,
    request: UpdateOrderRequest,
    session: DatabaseSession,
) -> Order:
    return update_admin_order(session, order_id, request.status, request.admin_note)


@router.post("/orders/{order_id}/archive", response_model=AdminOrderResponse)
def post_archive_order(order_id: int, session: DatabaseSession) -> Order:
    return archive_admin_order(session, order_id)


@router.post("/orders/{order_id}/restore", response_model=AdminOrderResponse)
def post_restore_order(order_id: int, session: DatabaseSession) -> Order:
    return restore_admin_order(session, order_id)


@router.get("/expenses", response_model=list[ExpenseResponse])
def read_expenses(
    session: DatabaseSession,
    month: Annotated[str | None, Query(pattern=MONTH_PATTERN)] = None,
) -> list[Expense]:
    if month is None:
        return get_admin_expenses(session)
    year, month_number = parse_month(month)
    start_date, end_date = get_month_date_range(year, month_number)
    return get_admin_expenses(session, start_date, end_date)


@router.post(
    "/expenses",
    response_model=ExpenseResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_expense(
    request: ExpenseCreateRequest,
    session: DatabaseSession,
) -> Expense:
    return create_admin_expense(session, request)


@router.patch("/expenses/{expense_id}", response_model=ExpenseResponse)
def patch_expense(
    expense_id: int,
    request: ExpenseUpdateRequest,
    session: DatabaseSession,
) -> Expense:
    return update_admin_expense(session, expense_id, request)


@router.delete("/expenses/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_expense(expense_id: int, session: DatabaseSession) -> Response:
    delete_admin_expense(session, expense_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/walk-ins", response_model=list[WalkInSaleResponse])
def read_walk_in_sales(
    session: DatabaseSession,
    month: Annotated[str | None, Query(pattern=MONTH_PATTERN)] = None,
) -> list[WalkInSale]:
    return get_admin_walk_in_sales(session, month)


@router.post(
    "/walk-ins",
    response_model=WalkInSaleResponse,
    status_code=status.HTTP_201_CREATED,
)
def post_walk_in_sale(
    request: WalkInSaleCreateRequest,
    session: DatabaseSession,
) -> WalkInSale:
    return create_admin_walk_in_sale(session, request)


@router.post("/walk-ins/{sale_id}/void", response_model=WalkInSaleResponse)
def post_void_walk_in_sale(
    sale_id: int,
    request: WalkInSaleVoidRequest,
    session: DatabaseSession,
) -> WalkInSale:
    return void_admin_walk_in_sale(session, sale_id, request)


@router.get("/settings", response_model=SettingsResponse)
def read_settings(session: DatabaseSession) -> SettingsResponse:
    setting = get_admin_settings(session)
    return SettingsResponse(
        unit_price=setting.unit_price,
        delivery_fee=setting.delivery_fee,
        is_open=setting.is_open,
    )


@router.patch("/settings", response_model=SettingsResponse)
def patch_settings(
    request: UpdateSettingsRequest,
    session: DatabaseSession,
) -> SettingsResponse:
    setting = update_admin_settings(session, request)
    return SettingsResponse(
        unit_price=setting.unit_price,
        delivery_fee=setting.delivery_fee,
        is_open=setting.is_open,
    )
