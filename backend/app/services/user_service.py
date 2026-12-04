import math
import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.schemas.user import UserCreateRequest, UserUpdateRequest


def list_users(
    db: Session,
    *,
    search: str | None = None,
    role: UserRole | None = None,
    is_active: bool | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict:
    filters = []
    if search:
        term = f"%{search.strip()}%"
        filters.append(or_(User.full_name.ilike(term), User.email.ilike(term)))
    if role is not None:
        filters.append(User.role == role)
    if is_active is not None:
        filters.append(User.is_active == is_active)

    count_stmt = select(func.count(User.id))
    query_stmt = select(User)
    if filters:
        count_stmt = count_stmt.where(*filters)
        query_stmt = query_stmt.where(*filters)

    total = db.scalar(count_stmt) or 0
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1

    items = list(
        db.scalars(
            query_stmt.order_by(User.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def get_user_by_id(db: Session, user_id: uuid.UUID) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise NotFoundError("User not found.")
    return user


def create_user(db: Session, payload: UserCreateRequest) -> User:
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        raise ConflictError("A user with this email already exists.")

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=payload.is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def update_user(
    db: Session,
    user_id: uuid.UUID,
    payload: UserUpdateRequest,
    acting_admin: User,
) -> User:
    user = get_user_by_id(db, user_id)

    if payload.email is not None and payload.email != user.email:
        existing = db.scalar(select(User).where(User.email == payload.email))
        if existing is not None:
            raise ConflictError("A user with this email already exists.")
        user.email = payload.email

    if payload.full_name is not None:
        user.full_name = payload.full_name

    if payload.role is not None and payload.role != user.role:
        if user.id == acting_admin.id and payload.role != UserRole.ADMIN:
            raise BadRequestError("You cannot remove your own Administrator role.")
        user.role = payload.role

    if payload.is_active is not None and payload.is_active != user.is_active:
        if user.id == acting_admin.id and not payload.is_active:
            raise BadRequestError("You cannot deactivate your own account.")
        user.is_active = payload.is_active

    if payload.password is not None:
        user.password_hash = hash_password(payload.password)

    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def delete_user(db: Session, user_id: uuid.UUID, acting_admin: User) -> None:
    user = get_user_by_id(db, user_id)
    if user.id == acting_admin.id:
        raise BadRequestError("You cannot delete your own account.")
    db.delete(user)
    db.commit()

