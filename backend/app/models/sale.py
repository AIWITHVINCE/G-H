from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Integer, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Sale(Base):
    __tablename__ = "sales"
    __table_args__ = (
        UniqueConstraint("order_id", name="uq_sales_order_id"),
        CheckConstraint("order_id > 0", name="ck_sales_order_id_positive"),
        CheckConstraint("quantity > 0", name="ck_sales_quantity_positive"),
        CheckConstraint("amount >= 0", name="ck_sales_amount_nonnegative"),
        CheckConstraint("delivery_fee >= 0", name="ck_sales_delivery_fee_nonnegative"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(Integer, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    delivery_fee: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), index=True
    )
