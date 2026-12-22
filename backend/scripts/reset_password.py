from app.core.config import get_settings
from app.core.database import get_session_factory
from app.core.security import hash_password
from app.repositories.admins import get_admin_by_email, update_admin_password


def main() -> None:
    settings = get_settings()
    email = settings.admin_email.strip().lower()
    if not email or not settings.admin_password:
        raise SystemExit(
            "Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env before running this script."
        )

    with get_session_factory().begin() as session:
        admin = get_admin_by_email(session, email)
        if admin is None:
            raise SystemExit(f"No admin account exists for {email}.")
        update_admin_password(session, admin, hash_password(settings.admin_password))
    print(f"Reset the password for {email}.")


if __name__ == "__main__":
    main()
