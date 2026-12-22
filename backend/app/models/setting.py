from sqlalchemy import Boolean, CheckConstraint, Integer
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class Setting(Base):
    __tablename__ = "settings"
    __table_args__ = (
        CheckConstraint("id = 1", name="ck_settings_singleton"),
        CheckConstraint("unit_price >= 0", name="ck_settings_unit_price_nonnegative"),
        CheckConstraint("delivery_fee >= 0", name="ck_settings_delivery_fee_nonnegative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    unit_price: Mapped[int] = mapped_column(Integer, nullable=False)
    delivery_fee: Mapped[int] = mapped_column(Integer, nullable=False, default=500)
    is_open: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
