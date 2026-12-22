from pydantic import BaseModel, Field

from app.schemas.common import MAX_MONEY_CENTAVOS


class SettingsResponse(BaseModel):
    unit_price: int
    delivery_fee: int
    is_open: bool


class UpdateSettingsRequest(BaseModel):
    unit_price: int = Field(ge=0, le=MAX_MONEY_CENTAVOS)
    delivery_fee: int = Field(ge=0, le=MAX_MONEY_CENTAVOS)
    is_open: bool
