import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.comment import CommentCreateRequest, CommentResponse
from app.services import comment_service

router = APIRouter(prefix="/tasks", tags=["Comments"])


@router.get("/{task_id}/comments", response_model=list[CommentResponse])
def list_comments(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return comment_service.list_task_comments(db, task_id, current_user)


@router.post(
    "/{task_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_comment(
    task_id: uuid.UUID,
    payload: CommentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return comment_service.create_task_comment(db, task_id, payload, current_user)

