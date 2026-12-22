from datetime import UTC, datetime, timedelta

from sqlalchemy.orm import Session

from app.models.order import Order
from app.repositories.orders import archive_order, purge_expired_archived_orders, restore_order


def make_order(status: str, tracking_code: str) -> Order:
    return Order(
        tracking_code=tracking_code,
        full_name="Test Customer",
        purok="Purok 1",
        quantity=1,
        unit_price=1000,
        delivery_fee=0,
        total=1000,
        fulfillment="PICKUP",
        status=status,
    )


def test_only_received_or_cancelled_orders_can_be_archived(session: Session) -> None:
    active = make_order("PROCESSING", "WRS-ACTIVE01")
    received = make_order("RECEIVED", "WRS-RECEIVE01")
    session.add_all([active, received])
    session.flush()

    assert archive_order(session, active) is False
    assert archive_order(session, received) is True
    assert received.archived_at is not None


def test_archived_order_can_be_restored_before_purge(session: Session) -> None:
    order = make_order("CANCELLED", "WRS-RESTORE01")
    order.archived_at = datetime(2026, 7, 1, tzinfo=UTC)
    session.add(order)
    session.flush()

    assert restore_order(session, order) is True
    assert order.archived_at is None


def test_archived_order_can_be_restored_until_the_cron_purges_it(session: Session) -> None:
    now = datetime(2026, 7, 5, tzinfo=UTC)
    order = make_order("RECEIVED", "WRS-TOOLATE01")
    order.archived_at = now - timedelta(days=3)
    session.add(order)
    session.flush()

    assert restore_order(session, order) is True
    assert order.archived_at is None


def test_purge_removes_orders_archived_for_three_days(session: Session) -> None:
    now = datetime(2026, 7, 5, tzinfo=UTC)
    expired = make_order("RECEIVED", "WRS-EXPIRED01")
    expired.archived_at = now - timedelta(days=3)
    recent = make_order("CANCELLED", "WRS-RECENT01")
    recent.archived_at = now - timedelta(days=2)
    active = make_order("PROCESSING", "WRS-ACTIVE02")
    active.archived_at = now - timedelta(days=4)
    session.add_all([expired, recent, active])
    session.flush()

    assert purge_expired_archived_orders(session, now=now) == 1
    assert session.get(Order, expired.id) is None
    assert session.get(Order, recent.id) is not None
    assert session.get(Order, active.id) is not None
