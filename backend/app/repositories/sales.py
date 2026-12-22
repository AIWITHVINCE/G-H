from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.models.sale import Sale


def create_sale(
    session: Session,
    *,
    order_id: int,
    quantity: int,
    amount: int,
    delivery_fee: int,
    received_at: datetime | None = None,
) -> Sale:
    sale = Sale(
        order_id=order_id,
        quantity=quantity,
        amount=amount,
        delivery_fee=delivery_fee,
        received_at=received_at or datetime.now(UTC),
    )
    session.add(sale)
    session.flush()
    return sale
