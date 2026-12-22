from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.walk_in_sale import WalkInSale


def create_walk_in_sale(
    session: Session,
    *,
    quantity: int,
    unit_price: int,
    amount: int,
    sold_at: datetime,
) -> WalkInSale:
    sale = WalkInSale(
        quantity=quantity,
        unit_price=unit_price,
        amount=amount,
        sold_at=sold_at,
    )
    session.add(sale)
    session.flush()
    return sale


def list_walk_in_sales(
    session: Session,
    *,
    start_at: datetime | None = None,
    end_at: datetime | None = None,
    limit: int | None = None,
) -> list[WalkInSale]:
    statement = select(WalkInSale)
    if start_at is not None:
        statement = statement.where(WalkInSale.sold_at >= start_at)
    if end_at is not None:
        statement = statement.where(WalkInSale.sold_at < end_at)
    statement = statement.order_by(WalkInSale.sold_at.desc(), WalkInSale.id.desc())
    if limit is not None:
        statement = statement.limit(limit)
    return list(session.scalars(statement))


def get_walk_in_sale_for_update(session: Session, sale_id: int) -> WalkInSale | None:
    return session.scalar(
        select(WalkInSale).where(WalkInSale.id == sale_id).with_for_update()
    )


def void_walk_in_sale(
    session: Session,
    sale: WalkInSale,
    *,
    reason: str,
    voided_at: datetime,
) -> WalkInSale:
    sale.void_reason = reason
    sale.voided_at = voided_at
    session.flush()
    return sale
