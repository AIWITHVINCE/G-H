from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import case, delete
from sqlalchemy.dialects.postgresql import insert as postgresql_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.models.rate_limit import RateLimitBucket


@dataclass(frozen=True)
class RateLimitResult:
    allowed: bool
    retry_after_seconds: int


def consume_rate_limit(
    session: Session,
    *,
    bucket_key: str,
    limit: int,
    window_seconds: int,
    now: datetime | None = None,
) -> RateLimitResult:
    current_time = now or datetime.now(UTC)
    window_cutoff = current_time - timedelta(seconds=window_seconds)
    dialect = session.get_bind().dialect.name
    if dialect == "postgresql":
        insert_statement = postgresql_insert(RateLimitBucket)
    elif dialect == "sqlite":
        insert_statement = sqlite_insert(RateLimitBucket)
    else:
        raise RuntimeError(f"Unsupported rate-limit database dialect: {dialect}")

    expired_window = RateLimitBucket.window_started_at <= window_cutoff
    statement = insert_statement.values(
        bucket_key=bucket_key,
        window_started_at=current_time,
        request_count=1,
    )
    statement = statement.on_conflict_do_update(
        index_elements=[RateLimitBucket.bucket_key],
        set_={
            "window_started_at": case(
                (expired_window, current_time),
                else_=RateLimitBucket.window_started_at,
            ),
            "request_count": case(
                (expired_window, 1),
                else_=RateLimitBucket.request_count + 1,
            ),
        },
    ).returning(RateLimitBucket.window_started_at, RateLimitBucket.request_count)

    window_started_at, request_count = session.execute(statement).one()
    if window_started_at.tzinfo is None:
        window_started_at = window_started_at.replace(tzinfo=UTC)
    retry_after = max(
        1,
        window_seconds - int((current_time - window_started_at).total_seconds()),
    )
    return RateLimitResult(
        allowed=request_count <= limit,
        retry_after_seconds=retry_after,
    )


def delete_expired_rate_limit_buckets(session: Session, *, now: datetime | None = None) -> int:
    cutoff = (now or datetime.now(UTC)) - timedelta(days=30)
    result = session.execute(
        delete(RateLimitBucket).where(RateLimitBucket.window_started_at < cutoff)
    )
    return result.rowcount or 0
