from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.schemas.common import MAX_MONEY_CENTAVOS, Fulfillment, OrderStatus

CustomerName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)
]
PurokName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class CreateOrderRequest(BaseModel):
    full_name: CustomerName
    purok: PurokName
    quantity: int = Field(gt=0, le=MAX_MONEY_CENTAVOS)
    fulfillment: Fulfillment


class CreateOrderResponse(BaseModel):
    tracking_code: str
    quantity: int
    unit_price: int
    delivery_fee: int
    total: int
    fulfillment: Fulfillment
    status: OrderStatus
    created_at: datetime


class AdminOrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tracking_code: str
    full_name: str
    purok: str
    quantity: int
    unit_price: int
    delivery_fee: int
    total: int
    fulfillment: Fulfillment
    status: OrderStatus
    admin_note: str
    created_at: datetime
    updated_at: datetime
    archived_at: datetime | None


class UpdateOrderRequest(BaseModel):
    status: OrderStatus
    admin_note: str = Field(default="", max_length=200)


class TrackingOrderResponse(BaseModel):
    tracking_code: str
    customer_name: str
    quantity: int
    unit_price: int
    delivery_fee: int
    total: int
    fulfillment: Fulfillment
    status: OrderStatus
    admin_note: str
    created_at: datetime


class StoreResponse(BaseModel):
    unit_price: int
    delivery_fee: int
    is_open: bool
