from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.common import MAX_MONEY_CENTAVOS, ExpenseCategory


class ExpenseCreateRequest(BaseModel):
    category: ExpenseCategory
    amount: int = Field(ge=0, le=MAX_MONEY_CENTAVOS)
    spent_on: date
    description: str = Field(default="", max_length=1000)


class ExpenseUpdateRequest(BaseModel):
    category: ExpenseCategory | None = None
    amount: int | None = Field(default=None, ge=0, le=MAX_MONEY_CENTAVOS)
    spent_on: date | None = None
    description: str | None = Field(default=None, max_length=1000)

    @model_validator(mode="after")
    def require_at_least_one_field(self) -> "ExpenseUpdateRequest":
        if not any(getattr(self, field_name) is not None for field_name in self.model_fields_set):
            raise ValueError("Provide at least one expense field to update.")
        return self


class ExpenseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category: ExpenseCategory
    amount: int
    spent_on: date
    description: str
    created_at: datetime
