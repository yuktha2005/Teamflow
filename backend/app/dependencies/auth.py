import uuid
from typing import Callable

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.database.connection import get_db
from app.models.user import User, UserRole


def _extract_token(request: Request) -> str | None:
    settings = get_settings()
    cookie_token = request.cookies.get(settings.COOKIE_NAME)
    if cookie_token:
        return cookie_token

    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.lower().startswith("bearer "):
        return auth_header.split(" ", 1)[1].strip()
    return None


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
) -> User:
    token = _extract_token(request)
    if not token:
        raise UnauthorizedError("Authentication credentials were not provided.")

    payload = decode_access_token(token)
    try:
        user_id = uuid.UUID(str(payload["sub"]))
    except (ValueError, KeyError) as exc:
        raise UnauthorizedError("Invalid authentication token subject.") from exc

    user = db.get(User, user_id)
    if user is None:
        raise UnauthorizedError("Authenticated user no longer exists.")
    if not user.is_active:
        raise ForbiddenError("Account is deactivated. Please contact an administrator.")
    return user


def require_roles(*allowed_roles: UserRole) -> Callable[[User], User]:
    """Return a dependency that enforces the authenticated user has an allowed role."""

    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise ForbiddenError(
                f"Access denied. Required role: {', '.join(r.value for r in allowed_roles)}."
            )
        return current_user

    return role_checker

