from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.security import verify_password
from app.models.admin import Admin
from app.repositories.admins import get_admin, get_admin_by_email

ADMIN_SESSION_MAX_AGE_SECONDS = 8 * 60 * 60
ADMIN_SESSION_SALT = "water-station-admin-session-v1"


def authenticate_admin(session: Session, email: str, password: str) -> Admin | None:
    admin = get_admin_by_email(session, email.strip().lower())
    if admin is None or not verify_password(admin.password_hash, password):
        return None
    return admin


def create_admin_session_token(admin: Admin) -> str:
    settings = get_settings()
    if len(settings.session_secret) < 32:
        raise RuntimeError("SESSION_SECRET must contain at least 32 characters.")
    serializer = URLSafeTimedSerializer(settings.session_secret, salt=ADMIN_SESSION_SALT)
    return serializer.dumps({"admin_id": admin.id})


def get_admin_from_session(
    session: Session, token: str, settings: Settings | None = None
) -> Admin | None:
    config = settings or get_settings()
    if len(config.session_secret) < 32:
        raise RuntimeError("SESSION_SECRET must contain at least 32 characters.")
    serializer = URLSafeTimedSerializer(config.session_secret, salt=ADMIN_SESSION_SALT)
    try:
        payload = serializer.loads(token, max_age=ADMIN_SESSION_MAX_AGE_SECONDS)
    except (BadSignature, SignatureExpired):
        return None
    admin_id = payload.get("admin_id")
    if not isinstance(admin_id, int):
        return None
    admin = get_admin(session)
    return admin if admin is not None and admin.id == admin_id else None
