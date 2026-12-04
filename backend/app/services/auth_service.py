from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, ForbiddenError, UnauthorizedError
from app.core.security import hash_password, verify_password
from app.models.user import User, UserRole
from app.schemas.auth import LoginRequest, ProfileUpdateRequest, RegisterRequest


def register_developer(db: Session, payload: RegisterRequest) -> User:
    """Register a new public user strictly with the DEVELOPER role."""
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise ConflictError("An account with this email already exists.")

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=UserRole.DEVELOPER,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, payload: LoginRequest) -> User:
    """Authenticate user credentials and enforce active status."""
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise UnauthorizedError("Invalid email or password.")
    if not user.is_active:
        raise ForbiddenError("Your account has been deactivated. Please contact an administrator.")
    return user


def update_own_profile(db: Session, current_user: User, payload: ProfileUpdateRequest) -> User:
    """Update the authenticated user's name and optionally password."""
    if payload.full_name is not None:
        current_user.full_name = payload.full_name

    if payload.new_password is not None:
        if not payload.current_password:
            raise BadRequestError("Current password is required to set a new password.")
        if not verify_password(payload.current_password, current_user.password_hash):
            raise BadRequestError("Current password is incorrect.")
        current_user.password_hash = hash_password(payload.new_password)

    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return current_user

