from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_session
from app.models.admin import Admin
from app.services.auth import get_admin_from_session
from app.services.rate_limits import consume_client_rate_limit

ADMIN_SESSION_COOKIE = "water_station_admin"
DatabaseSession = Annotated[Session, Depends(get_session)]


def get_current_admin(
    request: Request,
    session: DatabaseSession,
) -> Admin:
    token = request.cookies.get(ADMIN_SESSION_COOKIE)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin login required."
        )
    admin = get_admin_from_session(session, token)
    if admin is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin login required."
        )
    return admin


def rate_limit(scope: str, *, limit: int, window_seconds: int) -> Callable[..., None]:
    def enforce_rate_limit(request: Request, session: DatabaseSession) -> None:
        client_identifier = request.client.host if request.client is not None else "unknown"
        result = consume_client_rate_limit(
            session,
            scope=scope,
            client_identifier=client_identifier,
            limit=limit,
            window_seconds=window_seconds,
        )
        session.commit()
        if not result.allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests. Try again later.",
                headers={"Retry-After": str(result.retry_after_seconds)},
            )

    return enforce_rate_limit
