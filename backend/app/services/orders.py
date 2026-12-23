import secrets
from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models.order import Order
from app.models.setting import Setting
from app.repositories.orders import archive_order as archive_order_record
from app.repositories.orders import create_order as create_order_record
from app.repositories.orders import (
    get_order_by_tracking_code,
    get_order_for_update,
    list_orders,
    update_order_status,
)
from app.repositories.orders import restore_order as restore_order_record
from app.repositories.sales import create_sale
from app.repositories.settings import get_settings_row
from app.schemas.common import Fulfillment, OrderStatus
from app.schemas.orders import CreateOrderRequest
from app.services.errors import ServiceError

MAX_DATABASE_INTEGER = 2_147_483_647
TRACKING_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
ORDER_STATUS_ORDER = {
    OrderStatus.PLACED: 0,
    OrderStatus.NOTICED: 1,
    OrderStatus.PROCESSING: 2,
    OrderStatus.READY: 3,
    OrderStatus.RECEIVED: 4,
}


def require_settings(session: Session) -> Setting:
    settings = get_settings_row(session)
    if settings is None:
        raise ServiceError(503, "Store pricing has not been configured.")
    return settings


def get_store(session: Session) -> Setting:
    return require_settings(session)


def create_customer_order(session: Session, request: CreateOrderRequest) -> Order:
    settings = require_settings(session)
    if not settings.is_open:
        raise ServiceError(409, "The store is currently closed.")

    delivery_fee = (
        settings.delivery_fee * request.quantity
        if request.fulfillment == Fulfillment.DELIVERY
        else 0
    )
    subtotal = settings.unit_price * request.quantity
    total = subtotal + delivery_fee
    if total > MAX_DATABASE_INTEGER:
        raise ServiceError(422, "The order total is too large.")

    tracking_code = "WRS-" + "".join(secrets.choice(TRACKING_ALPHABET) for _ in range(12))
    order = Order(
        tracking_code=tracking_code,
        full_name=request.full_name,
        purok=request.purok,
        quantity=request.quantity,
        unit_price=settings.unit_price,
        delivery_fee=delivery_fee,
        total=total,
        fulfillment=request.fulfillment.value,
        status=OrderStatus.PLACED.value,
        admin_note="",
    )
    return create_order_record(session, order)


def get_tracking_order(session: Session, tracking_code: str) -> Order:
    order = get_order_by_tracking_code(session, tracking_code)
    if order is None:
        raise ServiceError(404, "No order was found for that tracking code.")
    return order


def get_admin_orders(
    session: Session,
    *,
    status: OrderStatus | None = None,
    purok: str | None = None,
    fulfillment: Fulfillment | None = None,
    search: str | None = None,
    archived: bool = False,
) -> list[Order]:
    return list_orders(
        session,
        status=status.value if status else None,
        purok=purok,
        fulfillment=fulfillment.value if fulfillment else None,
        search=search,
        archived_only=archived,
    )


def mask_customer_name(full_name: str) -> str:
    name_parts = full_name.split()
    if len(name_parts) < 2:
        return name_parts[0]
    return f"{name_parts[0]} {name_parts[-1][0]}."


def update_admin_order(
    session: Session,
    order_id: int,
    status: OrderStatus,
    admin_note: str,
) -> Order:
    order = get_order_for_update(session, order_id)
    if order is None:
        raise ServiceError(404, "Order not found.")

    current_status = OrderStatus(order.status)
    if status != current_status:
        if current_status == OrderStatus.CANCELLED:
            raise ServiceError(409, "Cancelled orders cannot be reopened.")
        if status == OrderStatus.CANCELLED:
            if current_status == OrderStatus.RECEIVED:
                raise ServiceError(409, "This order can no longer be cancelled.")
        elif ORDER_STATUS_ORDER[status] <= ORDER_STATUS_ORDER[current_status]:
            raise ServiceError(409, "Order status cannot move backwards.")

    update_order_status(session, order, status.value, admin_note)
    if status == OrderStatus.RECEIVED and current_status != OrderStatus.RECEIVED:
        create_sale(
            session,
            order_id=order.id,
            quantity=order.quantity,
            amount=order.unit_price * order.quantity,
            delivery_fee=order.delivery_fee,
            received_at=datetime.now(UTC),
        )
    return order


def archive_admin_order(session: Session, order_id: int) -> Order:
    order = get_order_for_update(session, order_id)
    if order is None:
        raise ServiceError(404, "Order not found.")
    if not archive_order_record(session, order):
        raise ServiceError(409, "Only received or cancelled orders can be archived.")
    return order


def restore_admin_order(session: Session, order_id: int) -> Order:
    order = get_order_for_update(session, order_id)
    if order is None:
        raise ServiceError(404, "Order not found.")
    if not restore_order_record(session, order):
        raise ServiceError(409, "This order cannot be restored.")
    return order
