from datetime import UTC, datetime, timedelta

from sqlalchemy.orm import Session

from app.repositories.rate_limits import consume_rate_limit


def test_rate_limit_is_shared_between_sessions_and_resets_after_window(session: Session) -> None:
    now = datetime(2026, 12, 22, 12, tzinfo=UTC)
    first = consume_rate_limit(
        session,
        bucket_key="shared-client-scope",
        limit=2,
        window_seconds=60,
        now=now,
    )
    session.commit()

    with Session(session.get_bind()) as second_session:
        second = consume_rate_limit(
            second_session,
            bucket_key="shared-client-scope",
            limit=2,
            window_seconds=60,
            now=now + timedelta(seconds=1),
        )
        second_session.commit()

    third = consume_rate_limit(
        session,
        bucket_key="shared-client-scope",
        limit=2,
        window_seconds=60,
        now=now + timedelta(seconds=2),
    )
    after_window = consume_rate_limit(
        session,
        bucket_key="shared-client-scope",
        limit=2,
        window_seconds=60,
        now=now + timedelta(seconds=61),
    )

    assert first.allowed is True
    assert second.allowed is True
    assert third.allowed is False
    assert third.retry_after_seconds > 0
    assert after_window.allowed is True
