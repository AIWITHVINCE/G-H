from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.schemas.common import MAX_MONEY_CENTAVOS


class WalkInSaleCreateRequest(BaseModel):
    quantity: int = Field(gt=0, le=MAX_MONEY_CENTAVOS)


class WalkInSaleVoidRequest(BaseModel):
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class WalkInSaleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    quantity: int
    unit_price: int
    amount: int
    sold_at: datetime
    voided_at: datetime | None
    void_reason: str | None
