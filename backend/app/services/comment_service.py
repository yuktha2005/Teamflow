import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.activity_log import ActivityLog
from app.models.comment import Comment
from app.models.user import User
from app.schemas.comment import CommentCreateRequest
from app.services.task_service import ensure_task_access


def list_task_comments(
    db: Session,
    task_id: uuid.UUID,
    current_user: User,
) -> list[Comment]:
    ensure_task_access(db, task_id, current_user)
    return list(
        db.scalars(
            select(Comment)
            .options(joinedload(Comment.author))
            .where(Comment.task_id == task_id)
            .order_by(Comment.created_at.asc())
        ).unique()
    )


def create_task_comment(
    db: Session,
    task_id: uuid.UUID,
    payload: CommentCreateRequest,
    current_user: User,
) -> Comment:
    task = ensure_task_access(db, task_id, current_user)

    comment = Comment(
        task_id=task.id,
        user_id=current_user.id,
        message=payload.message,
    )
    db.add(comment)
    db.add(
        ActivityLog(
            task_id=task.id,
            project_id=task.project_id,
            user_id=current_user.id,
            action="COMMENT_ADDED",
            new_value=payload.message[:160],
        )
    )
    db.commit()

    return db.scalar(
        select(Comment)
        .options(joinedload(Comment.author))
        .where(Comment.id == comment.id)
    )

