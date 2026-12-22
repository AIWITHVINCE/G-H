from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.order import Order

ACTIVE_STATUSES = ("PLACED", "NOTICED", "PROCESSING", "READY")


def get_today_order_count(session: Session, start_at: datetime, end_at: datetime) -> int:
    return int(
        session.scalar(
            select(func.count(Order.id)).where(
                Order.created_at >= start_at,
                Order.created_at < end_at,
                Order.archived_at.is_(None),
            )
        )
        or 0
    )


def get_active_order_counts(session: Session) -> dict[str, int]:
    rows = session.execute(
        select(Order.status, func.count(Order.id))
        .where(Order.status.in_(ACTIVE_STATUSES), Order.archived_at.is_(None))
        .group_by(Order.status)
    )
    counts = {status: 0 for status in ACTIVE_STATUSES}
    counts.update({status: count for status, count in rows})
    return counts
