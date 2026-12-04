import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import require_roles
from app.models.user import User, UserRole
from app.schemas.common import PaginatedResponse
from app.schemas.task import TaskResponse, TaskReviewRequest
from app.services import task_service

router = APIRouter(tags=["Reviews"])


@router.get("/reviews", response_model=PaginatedResponse[TaskResponse])
def list_reviews(
    project_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
    db: Session = Depends(get_db),
):
    return task_service.list_reviews(
        db,
        current_user,
        project_id=project_id,
        page=page,
        page_size=page_size,
    )


@router.post("/tasks/{task_id}/review", response_model=TaskResponse)
def review_task(
    task_id: uuid.UUID,
    payload: TaskReviewRequest,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
    db: Session = Depends(get_db),
):
    return task_service.review_task(db, task_id, payload, current_user)

