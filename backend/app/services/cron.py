from sqlalchemy.orm import Session

from app.repositories.orders import purge_expired_archived_orders
from app.services.rate_limit_cleanup import clean_expired_rate_limit_buckets


def purge_expired_data(session: Session) -> int:
    purged_orders = purge_expired_archived_orders(session)
    clean_expired_rate_limit_buckets(session)
    return purged_orders
