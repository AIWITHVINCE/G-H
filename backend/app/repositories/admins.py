from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.admin import Admin


def get_admin_by_email(session: Session, email: str) -> Admin | None:
    return session.scalar(select(Admin).where(Admin.email == email))


def get_admin(session: Session) -> Admin | None:
    return session.get(Admin, 1)


def create_admin(session: Session, email: str, password_hash: str) -> Admin:
    admin = Admin(id=1, email=email, password_hash=password_hash)
    session.add(admin)
    session.flush()
    return admin


def update_admin_password(session: Session, admin: Admin, password_hash: str) -> None:
    admin.password_hash = password_hash
    session.flush()
