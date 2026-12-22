from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Index, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class WalkInSale(Base):
    __tablename__ = "walk_in_sales"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_walk_in_sales_quantity_positive"),
        CheckConstraint("unit_price >= 0", name="ck_walk_in_sales_unit_price_nonnegative"),
        CheckConstraint("amount >= 0", name="ck_walk_in_sales_amount_nonnegative"),
        CheckConstraint(
            "(voided_at IS NULL AND void_reason IS NULL) OR "
            "(voided_at IS NOT NULL AND length(void_reason) > 0)",
            name="ck_walk_in_sales_void_reason",
        ),
        Index("ix_walk_in_sales_sold_at", "sold_at"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[int] = mapped_column(Integer, nullable=False)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    sold_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    voided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    void_reason: Mapped[str | None] = mapped_column(Text)
