from sqlalchemy.orm import Session

from app.repositories.rate_limits import delete_expired_rate_limit_buckets


def clean_expired_rate_limit_buckets(session: Session) -> int:
    return delete_expired_rate_limit_buckets(session)
