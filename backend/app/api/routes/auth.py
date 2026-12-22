from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.api.dependencies import (
    ADMIN_SESSION_COOKIE,
    DatabaseSession,
    get_current_admin,
    rate_limit,
)
from app.models.admin import Admin
from app.schemas.auth import AdminResponse, LoginRequest
from app.services.auth import (
    ADMIN_SESSION_MAX_AGE_SECONDS,
    authenticate_admin,
    create_admin_session_token,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/login",
    response_model=AdminResponse,
    dependencies=[Depends(rate_limit("admin-login", limit=5, window_seconds=900))],
)
def login(
    request: LoginRequest,
    response: Response,
    session: DatabaseSession,
) -> AdminResponse:
    admin = authenticate_admin(session, request.email, request.password)
    if admin is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email or password is incorrect.",
        )
    response.set_cookie(
        key=ADMIN_SESSION_COOKIE,
        value=create_admin_session_token(admin),
        max_age=ADMIN_SESSION_MAX_AGE_SECONDS,
        httponly=True,
        secure=True,
        samesite="lax",
        path="/api",
    )
    response.headers["Cache-Control"] = "no-store"
    return AdminResponse(id=admin.id, email=admin.email)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> Response:
    response.delete_cookie(
        key=ADMIN_SESSION_COOKIE,
        path="/api",
        httponly=True,
        secure=True,
        samesite="lax",
    )
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=AdminResponse)
def read_current_admin(
    admin: Annotated[Admin, Depends(get_current_admin)],
) -> AdminResponse:
    return AdminResponse(id=admin.id, email=admin.email)
