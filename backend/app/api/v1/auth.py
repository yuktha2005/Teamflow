from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token
from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    AuthUserResponse,
    LoginRequest,
    ProfileUpdateRequest,
    RegisterRequest,
)
from app.schemas.common import MessageResponse
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_auth_cookie(response: Response, user: User) -> None:
    settings = get_settings()
    token = create_access_token(subject=str(user.id), role=user.role.value)
    response.set_cookie(
        key=settings.COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    user = auth_service.register_developer(db, payload)
    _set_auth_cookie(response, user)
    return AuthResponse(
        user=AuthUserResponse.model_validate(user),
        message="Account registered successfully.",
    )


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    user = auth_service.authenticate_user(db, payload)
    _set_auth_cookie(response, user)
    return AuthResponse(
        user=AuthUserResponse.model_validate(user),
        message="Signed in successfully.",
    )


@router.post("/logout", response_model=MessageResponse)
def logout(response: Response):
    settings = get_settings()
    response.delete_cookie(
        key=settings.COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )
    return MessageResponse(message="Signed out successfully.")


@router.get("/me", response_model=AuthUserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    return AuthUserResponse.model_validate(current_user)


@router.patch("/me", response_model=AuthUserResponse)
def update_me(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    updated = auth_service.update_own_profile(db, current_user, payload)
    return AuthUserResponse.model_validate(updated)

