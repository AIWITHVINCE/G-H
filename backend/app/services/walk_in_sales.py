from datetime import UTC, date, datetime, time

from sqlalchemy.orm import Session

from app.models.walk_in_sale import WalkInSale
from app.repositories.finance import BUSINESS_TIMEZONE
from app.repositories.walk_in_sales import (
    create_walk_in_sale,
    get_walk_in_sale_for_update,
    list_walk_in_sales,
    void_walk_in_sale,
)
from app.schemas.common import MAX_MONEY_CENTAVOS
from app.schemas.walk_in_sales import WalkInSaleCreateRequest, WalkInSaleVoidRequest
from app.services.errors import ServiceError
from app.services.months import get_month_date_range, parse_month
from app.services.settings import get_admin_settings


def create_admin_walk_in_sale(
    session: Session, request: WalkInSaleCreateRequest
) -> WalkInSale:
    unit_price = get_admin_settings(session).unit_price
    amount = unit_price * request.quantity
    if amount > MAX_MONEY_CENTAVOS:
        raise ServiceError(422, "The walk-in sale total is too large.")
    return create_walk_in_sale(
        session,
        quantity=request.quantity,
        unit_price=unit_price,
        amount=amount,
        sold_at=datetime.now(UTC),
    )


def get_admin_walk_in_sales(session: Session, month: str | None = None) -> list[WalkInSale]:
    if month is None:
        return list_walk_in_sales(session)
    year, month_number = parse_month(month)
    start_date, end_date = get_month_date_range(year, month_number)
    start_at = datetime.combine(start_date, time.min, BUSINESS_TIMEZONE).astimezone(UTC)
    end_at = datetime.combine(
        date.fromordinal(end_date.toordinal() + 1), time.min, BUSINESS_TIMEZONE
    ).astimezone(UTC)
    return list_walk_in_sales(session, start_at=start_at, end_at=end_at)


def get_latest_walk_in_sales(session: Session, limit: int = 5) -> list[WalkInSale]:
    return list_walk_in_sales(session, limit=limit)


def void_admin_walk_in_sale(
    session: Session, sale_id: int, request: WalkInSaleVoidRequest
) -> WalkInSale:
    sale = get_walk_in_sale_for_update(session, sale_id)
    if sale is None:
        raise ServiceError(404, "Walk-in sale not found.")
    if sale.voided_at is not None:
        raise ServiceError(409, "This walk-in sale has already been voided.")
    return void_walk_in_sale(
        session,
        sale,
        reason=request.reason,
        voided_at=datetime.now(UTC),
    )
