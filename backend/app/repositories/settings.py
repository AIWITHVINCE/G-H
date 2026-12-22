from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.setting import Setting


def get_settings_row(session: Session) -> Setting | None:
    return session.scalar(select(Setting).where(Setting.id == 1))


def save_settings(
    session: Session,
    *,
    unit_price: int,
    delivery_fee: int,
    is_open: bool,
) -> Setting:
    setting = get_settings_row(session)
    if setting is None:
        setting = Setting(id=1, unit_price=unit_price, delivery_fee=delivery_fee, is_open=is_open)
        session.add(setting)
    else:
        setting.unit_price = unit_price
        setting.delivery_fee = delivery_fee
        setting.is_open = is_open
    session.flush()
    return setting
