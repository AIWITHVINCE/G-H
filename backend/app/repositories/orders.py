from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.models.order import Order

ARCHIVABLE_STATUSES = ("RECEIVED", "CANCELLED")
ARCHIVE_RETENTION = timedelta(days=3)


def create_order(session: Session, order: Order) -> Order:
    session.add(order)
    session.flush()
    return order


def get_order_by_id(session: Session, order_id: int) -> Order | None:
    return session.get(Order, order_id)


def get_order_for_update(session: Session, order_id: int) -> Order | None:
    return session.scalar(select(Order).where(Order.id == order_id).with_for_update())


def get_order_by_tracking_code(session: Session, tracking_code: str) -> Order | None:
    return session.scalar(select(Order).where(Order.tracking_code == tracking_code))


def list_orders(
    session: Session,
    *,
    status: str | None = None,
    purok: str | None = None,
    fulfillment: str | None = None,
    search: str | None = None,
    include_archived: bool = False,
    archived_only: bool = False,
) -> list[Order]:
    statement = select(Order)
    if archived_only:
        statement = statement.where(Order.archived_at.is_not(None))
    elif not include_archived:
        statement = statement.where(Order.archived_at.is_(None))
    if status is not None:
        statement = statement.where(Order.status == status)
    if purok is not None:
        statement = statement.where(Order.purok == purok)
    if fulfillment is not None:
        statement = statement.where(Order.fulfillment == fulfillment)
    if search:
        pattern = f"%{search}%"
        statement = statement.where(
            Order.full_name.ilike(pattern) | Order.tracking_code.ilike(pattern)
        )
    return list(session.scalars(statement.order_by(Order.created_at.desc())))


def update_order_status(session: Session, order: Order, status: str, admin_note: str) -> Order:
    order.status = status
    order.admin_note = admin_note
    session.flush()
    return order


def archive_order(session: Session, order: Order, *, archived_at: datetime | None = None) -> bool:
    if order.status not in ARCHIVABLE_STATUSES or order.archived_at is not None:
        return False
    order.archived_at = archived_at or datetime.now(UTC)
    session.flush()
    return True


def restore_order(session: Session, order: Order) -> bool:
    if order.archived_at is None or order.status not in ARCHIVABLE_STATUSES:
        return False
    result = session.execute(
        update(Order)
        .where(
            Order.id == order.id,
            Order.status.in_(ARCHIVABLE_STATUSES),
            Order.archived_at.is_not(None),
        )
        .values(archived_at=None)
    )
    return bool(result.rowcount)


def purge_expired_archived_orders(session: Session, *, now: datetime | None = None) -> int:
    cutoff = (now or datetime.now(UTC)) - ARCHIVE_RETENTION
    result = session.execute(
        delete(Order).where(
            Order.archived_at.is_not(None),
            Order.archived_at <= cutoff,
            Order.status.in_(ARCHIVABLE_STATUSES),
        )
    )
    session.flush()
    return result.rowcount or 0
