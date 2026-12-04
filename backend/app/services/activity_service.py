import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.activity_log import ActivityLog
from app.models.user import User
from app.services.project_service import ensure_project_access
from app.services.task_service import ensure_task_access


def list_task_activity(
    db: Session,
    task_id: uuid.UUID,
    current_user: User,
) -> list[ActivityLog]:
    ensure_task_access(db, task_id, current_user)
    return list(
        db.scalars(
            select(ActivityLog)
            .options(joinedload(ActivityLog.actor))
            .where(ActivityLog.task_id == task_id)
            .order_by(ActivityLog.created_at.desc())
        ).unique()
    )


def list_project_activity(
    db: Session,
    project_id: uuid.UUID,
    current_user: User,
) -> list[ActivityLog]:
    ensure_project_access(db, project_id, current_user)
    return list(
        db.scalars(
            select(ActivityLog)
            .options(joinedload(ActivityLog.actor))
            .where(ActivityLog.project_id == project_id)
            .order_by(ActivityLog.created_at.desc())
            .limit(100)
        ).unique()
    )

