import hashlib
from datetime import datetime

from sqlalchemy.orm import Session

from app.repositories.rate_limits import RateLimitResult, consume_rate_limit


def consume_client_rate_limit(
    session: Session,
    *,
    scope: str,
    client_identifier: str,
    limit: int,
    window_seconds: int,
    now: datetime | None = None,
) -> RateLimitResult:
    bucket_key = hashlib.sha256(f"{scope}:{client_identifier}".encode()).hexdigest()
    return consume_rate_limit(
        session,
        bucket_key=bucket_key,
        limit=limit,
        window_seconds=window_seconds,
        now=now,
    )
