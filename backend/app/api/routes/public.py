from typing import Annotated

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import DatabaseSession, rate_limit
from app.schemas.orders import (
    CreateOrderRequest,
    CreateOrderResponse,
    StoreResponse,
    TrackingOrderResponse,
)
from app.services.orders import (
    create_customer_order,
    get_store,
    get_tracking_order,
    mask_customer_name,
)

router = APIRouter(tags=["public"])
TRACKING_CODE_PATTERN = r"WRS-[A-Z0-9]{12}"


@router.get("/store", response_model=StoreResponse)
def read_store(session: DatabaseSession) -> StoreResponse:
    setting = get_store(session)
    return StoreResponse(
        unit_price=setting.unit_price,
        delivery_fee=setting.delivery_fee,
        is_open=setting.is_open,
    )


@router.post(
    "/orders",
    response_model=CreateOrderResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit("order-create", limit=5, window_seconds=60))],
)
def place_order(
    request: CreateOrderRequest,
    response: Response,
    session: DatabaseSession,
) -> CreateOrderResponse:
    order = create_customer_order(session, request)
    response.headers["Cache-Control"] = "no-store"
    return CreateOrderResponse.model_validate(order, from_attributes=True)


@router.get(
    "/orders/track/{tracking_code}",
    response_model=TrackingOrderResponse,
    dependencies=[Depends(rate_limit("tracking-lookup", limit=20, window_seconds=60))],
)
def track_order(
    tracking_code: Annotated[str, Path(pattern=TRACKING_CODE_PATTERN)],
    response: Response,
    session: DatabaseSession,
) -> TrackingOrderResponse:
    order = get_tracking_order(session, tracking_code)
    response.headers["Cache-Control"] = "no-store"
    return TrackingOrderResponse(
        tracking_code=order.tracking_code,
        customer_name=mask_customer_name(order.full_name),
        quantity=order.quantity,
        unit_price=order.unit_price,
        delivery_fee=order.delivery_fee,
        total=order.total,
        fulfillment=order.fulfillment,
        status=order.status,
        admin_note=order.admin_note,
        created_at=order.created_at,
    )
