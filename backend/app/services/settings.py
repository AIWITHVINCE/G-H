from sqlalchemy.orm import Session

from app.models.setting import Setting
from app.repositories.settings import get_settings_row, save_settings
from app.schemas.settings import UpdateSettingsRequest
from app.services.errors import ServiceError


def get_admin_settings(session: Session) -> Setting:
    setting = get_settings_row(session)
    if setting is None:
        raise ServiceError(404, "Store settings have not been initialized.")
    return setting


def update_admin_settings(session: Session, request: UpdateSettingsRequest) -> Setting:
    return save_settings(
        session,
        unit_price=request.unit_price,
        delivery_fee=request.delivery_fee,
        is_open=request.is_open,
    )
