import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user
from app.models.user import User
from app.schemas.activity import ActivityLogResponse
from app.services import activity_service

router = APIRouter(prefix="/tasks", tags=["Activity"])


@router.get("/{task_id}/activity", response_model=list[ActivityLogResponse])
def list_task_activity(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return activity_service.list_task_activity(db, task_id, current_user)

