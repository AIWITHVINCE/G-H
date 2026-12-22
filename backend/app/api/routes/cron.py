import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.api.dependencies import DatabaseSession
from app.core.config import get_settings
from app.services.cron import purge_expired_data

router = APIRouter(prefix="/cron", tags=["cron"])
bearer_scheme = HTTPBearer(auto_error=False)


@router.get("/purge")
def purge_archived_orders(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    session: DatabaseSession,
) -> dict[str, int]:
    cron_secret = get_settings().cron_secret
    if not cron_secret:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Cron authentication is not configured.",
        )
    if (
        credentials is None
        or credentials.scheme.lower() != "bearer"
        or not secrets.compare_digest(credentials.credentials, cron_secret)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid cron authorization.",
        )
    return {"purged_orders": purge_expired_data(session)}
