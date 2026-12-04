import math
import uuid
from datetime import date

from sqlalchemy import asc, desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import BadRequestError, ForbiddenError, NotFoundError
from app.models.activity_log import ActivityLog
from app.models.comment import Comment
from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User, UserRole
from app.schemas.task import (
    TaskCreateRequest,
    TaskReviewRequest,
    TaskStatusUpdateRequest,
    TaskUpdateRequest,
)


def _validate_task_assignee(db: Session, project_id: uuid.UUID, developer_id: uuid.UUID) -> User:
    dev = db.get(User, developer_id)
    if dev is None:
        raise BadRequestError("Assigned developer does not exist.")
    if not dev.is_active:
        raise BadRequestError("Assigned developer account is inactive.")
    if dev.role != UserRole.DEVELOPER:
        raise BadRequestError("Tasks can only be assigned to users with the DEVELOPER role.")

    membership = db.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.developer_id == developer_id,
        )
    )
    if membership is None:
        raise BadRequestError("Assigned developer must belong to the associated project.")
    return dev


def ensure_task_access(db: Session, task_id: uuid.UUID, current_user: User) -> Task:
    """Fetch a task and enforce strict role and ownership/project access rules."""
    task = db.scalar(
        select(Task)
        .options(
            joinedload(Task.project),
            joinedload(Task.assignee),
            joinedload(Task.creator),
        )
        .where(Task.id == task_id)
    )
    if task is None:
        raise NotFoundError("Task not found.")

    if current_user.role == UserRole.ADMIN:
        return task

    if current_user.role == UserRole.PROJECT_MANAGER:
        if task.project is None or task.project.manager_id != current_user.id:
            raise ForbiddenError("You do not have access to tasks outside your assigned projects.")
        return task

    if task.assigned_to != current_user.id:
        raise ForbiddenError("You can only access tasks assigned to you.")
    return task


def _get_comment_counts(db: Session, task_ids: list[uuid.UUID]) -> dict[uuid.UUID, int]:
    if not task_ids:
        return {}
    rows = db.execute(
        select(Comment.task_id, func.count(Comment.id))
        .where(Comment.task_id.in_(task_ids))
        .group_by(Comment.task_id)
    ).all()
    return {row[0]: int(row[1]) for row in rows}


def serialize_task(task: Task, comment_count: int = 0) -> dict:
    today = date.today()
    is_overdue = task.status != TaskStatus.COMPLETED and task.due_date < today
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "project_id": task.project_id,
        "assigned_to": task.assigned_to,
        "created_by": task.created_by,
        "priority": task.priority,
        "status": task.status,
        "start_date": task.start_date,
        "due_date": task.due_date,
        "created_at": task.created_at,
        "updated_at": task.updated_at,
        "is_overdue": is_overdue,
        "project": task.project,
        "assignee": task.assignee,
        "creator": task.creator,
        "comment_count": comment_count,
    }


def list_tasks(
    db: Session,
    current_user: User,
    *,
    search: str | None = None,
    status: TaskStatus | None = None,
    priority: TaskPriority | None = None,
    project_id: uuid.UUID | None = None,
    assigned_to: uuid.UUID | None = None,
    overdue_only: bool = False,
    sort_by: str = "due_date",
    sort_order: str = "asc",
    page: int = 1,
    page_size: int = 15,
) -> dict:
    filters = []
    if search:
        filters.append(Task.title.ilike(f"%{search.strip()}%"))
    if status is not None:
        filters.append(Task.status == status)
    if priority is not None:
        filters.append(Task.priority == priority)
    if project_id is not None:
        filters.append(Task.project_id == project_id)
    if assigned_to is not None:
        filters.append(Task.assigned_to == assigned_to)
    if overdue_only:
        filters.append(Task.status != TaskStatus.COMPLETED)
        filters.append(Task.due_date < date.today())

    if current_user.role == UserRole.PROJECT_MANAGER:
        pm_projects = select(Project.id).where(Project.manager_id == current_user.id)
        filters.append(Task.project_id.in_(pm_projects))
    elif current_user.role == UserRole.DEVELOPER:
        filters.append(Task.assigned_to == current_user.id)

    count_stmt = select(func.count(Task.id))
    query_stmt = select(Task).options(
        joinedload(Task.project),
        joinedload(Task.assignee),
        joinedload(Task.creator),
    )
    if filters:
        count_stmt = count_stmt.where(*filters)
        query_stmt = query_stmt.where(*filters)

    total = db.scalar(count_stmt) or 0
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1

    sort_col_map = {
        "due_date": Task.due_date,
        "created_at": Task.created_at,
        "updated_at": Task.updated_at,
        "priority": Task.priority,
        "status": Task.status,
    }
    sort_col = sort_col_map.get(sort_by, Task.due_date)
    order_expr = desc(sort_col) if sort_order.lower() == "desc" else asc(sort_col)

    tasks = list(
        db.scalars(
            query_stmt.order_by(order_expr, Task.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).unique()
    )
    counts = _get_comment_counts(db, [t.id for t in tasks])
    return {
        "items": [serialize_task(t, counts.get(t.id, 0)) for t in tasks],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def get_task_detail(db: Session, task_id: uuid.UUID, current_user: User) -> dict:
    task = ensure_task_access(db, task_id, current_user)
    counts = _get_comment_counts(db, [task.id])
    return serialize_task(task, counts.get(task.id, 0))


def create_task(db: Session, payload: TaskCreateRequest, current_user: User) -> dict:
    project = db.get(Project, payload.project_id)
    if project is None:
        raise NotFoundError("Project not found.")

    if current_user.role == UserRole.PROJECT_MANAGER and project.manager_id != current_user.id:
        raise ForbiddenError("You can only create tasks in your assigned projects.")

    dev = _validate_task_assignee(db, project.id, payload.assigned_to)

    task = Task(
        title=payload.title,
        description=payload.description,
        project_id=project.id,
        assigned_to=dev.id,
        created_by=current_user.id,
        priority=payload.priority,
        status=TaskStatus.PENDING,
        start_date=payload.start_date,
        due_date=payload.due_date,
    )
    db.add(task)
    db.flush()

    db.add(
        ActivityLog(
            task_id=task.id,
            project_id=project.id,
            user_id=current_user.id,
            action="TASK_CREATED",
            new_value=task.title,
        )
    )
    db.add(
        ActivityLog(
            task_id=task.id,
            project_id=project.id,
            user_id=current_user.id,
            action="TASK_ASSIGNED",
            new_value=dev.full_name,
        )
    )

    db.commit()
    return get_task_detail(db, task.id, current_user)


def update_task(
    db: Session,
    task_id: uuid.UUID,
    payload: TaskUpdateRequest,
    current_user: User,
) -> dict:
    task = ensure_task_access(db, task_id, current_user)
    if current_user.role == UserRole.DEVELOPER:
        raise ForbiddenError("Developers cannot edit task configuration or assignments.")

    if payload.title is not None and payload.title != task.title:
        db.add(
            ActivityLog(
                task_id=task.id,
                project_id=task.project_id,
                user_id=current_user.id,
                action="TASK_UPDATED",
                old_value=task.title,
                new_value=payload.title,
            )
        )
        task.title = payload.title

    if payload.description is not None:
        task.description = payload.description

    if payload.priority is not None and payload.priority != task.priority:
        db.add(
            ActivityLog(
                task_id=task.id,
                project_id=task.project_id,
                user_id=current_user.id,
                action="PRIORITY_CHANGED",
                old_value=task.priority.value,
                new_value=payload.priority.value,
            )
        )
        task.priority = payload.priority

    if payload.assigned_to is not None and payload.assigned_to != task.assigned_to:
        old_assignee_name = task.assignee.full_name if task.assignee else "Unassigned"
        new_dev = _validate_task_assignee(db, task.project_id, payload.assigned_to)
        task.assigned_to = new_dev.id
        db.add(
            ActivityLog(
                task_id=task.id,
                project_id=task.project_id,
                user_id=current_user.id,
                action="TASK_REASSIGNED",
                old_value=old_assignee_name,
                new_value=new_dev.full_name,
            )
        )

    new_start = payload.start_date if payload.start_date is not None else task.start_date
    new_due = payload.due_date if payload.due_date is not None else task.due_date
    if new_start is not None and new_due < new_start:
        raise BadRequestError("Task due date cannot be earlier than start date.")
    if payload.due_date is not None and payload.due_date != task.due_date:
        db.add(
            ActivityLog(
                task_id=task.id,
                project_id=task.project_id,
                user_id=current_user.id,
                action="DUE_DATE_CHANGED",
                old_value=task.due_date.isoformat(),
                new_value=payload.due_date.isoformat(),
            )
        )
    task.start_date = new_start
    task.due_date = new_due

    db.add(task)
    db.commit()
    return get_task_detail(db, task.id, current_user)


def delete_task(db: Session, task_id: uuid.UUID, current_user: User) -> None:
    task = ensure_task_access(db, task_id, current_user)
    if current_user.role == UserRole.DEVELOPER:
        raise ForbiddenError("Developers cannot delete tasks.")
    db.delete(task)
    db.commit()


def update_task_status(
    db: Session,
    task_id: uuid.UUID,
    payload: TaskStatusUpdateRequest,
    current_user: User,
) -> dict:
    task = ensure_task_access(db, task_id, current_user)
    old_status = task.status
    new_status = payload.status

    if old_status == new_status:
        raise BadRequestError(f"Task is already in {new_status.value} status.")

    action_name = "STATUS_CHANGED"

    if current_user.role == UserRole.DEVELOPER:
        if new_status == TaskStatus.COMPLETED:
            raise ForbiddenError(
                "Developers cannot mark tasks as Completed directly. Submit the task for review."
            )
        allowed_dev_transitions = {
            (TaskStatus.PENDING, TaskStatus.IN_PROGRESS),
            (TaskStatus.IN_PROGRESS, TaskStatus.IN_REVIEW),
        }
        if (old_status, new_status) not in allowed_dev_transitions:
            raise BadRequestError(
                f"Invalid workflow transition from {old_status.value} to {new_status.value} for a developer."
            )
        if new_status == TaskStatus.IN_REVIEW:
            action_name = "SUBMITTED_FOR_REVIEW"
    else:
        # ADMIN or PROJECT_MANAGER
        if old_status == TaskStatus.IN_REVIEW and new_status == TaskStatus.IN_PROGRESS:
            if not payload.comment:
                raise BadRequestError(
                    "Feedback comment is required when returning a task to In Progress."
                )
            action_name = "REVIEW_RETURNED"
        elif old_status == TaskStatus.IN_REVIEW and new_status == TaskStatus.COMPLETED:
            action_name = "REVIEW_APPROVED"
        elif new_status == TaskStatus.IN_REVIEW and old_status == TaskStatus.IN_PROGRESS:
            action_name = "SUBMITTED_FOR_REVIEW"

    task.status = new_status
    db.add(task)
    db.add(
        ActivityLog(
            task_id=task.id,
            project_id=task.project_id,
            user_id=current_user.id,
            action=action_name,
            old_value=old_status.value,
            new_value=new_status.value,
        )
    )

    if payload.comment:
        db.add(
            Comment(
                task_id=task.id,
                user_id=current_user.id,
                message=payload.comment,
            )
        )
        db.add(
            ActivityLog(
                task_id=task.id,
                project_id=task.project_id,
                user_id=current_user.id,
                action="COMMENT_ADDED",
                new_value=payload.comment[:160],
            )
        )

    db.commit()
    return get_task_detail(db, task.id, current_user)


def list_reviews(
    db: Session,
    current_user: User,
    *,
    project_id: uuid.UUID | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict:
    if current_user.role == UserRole.DEVELOPER:
        raise ForbiddenError("Only Project Managers and Administrators can access the review inbox.")

    filters = [Task.status == TaskStatus.IN_REVIEW]
    if project_id is not None:
        filters.append(Task.project_id == project_id)
    if current_user.role == UserRole.PROJECT_MANAGER:
        pm_projects = select(Project.id).where(Project.manager_id == current_user.id)
        filters.append(Task.project_id.in_(pm_projects))

    count_stmt = select(func.count(Task.id)).where(*filters)
    total = db.scalar(count_stmt) or 0
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1

    tasks = list(
        db.scalars(
            select(Task)
            .options(
                joinedload(Task.project),
                joinedload(Task.assignee),
                joinedload(Task.creator),
            )
            .where(*filters)
            .order_by(Task.due_date.asc(), Task.updated_at.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).unique()
    )
    counts = _get_comment_counts(db, [t.id for t in tasks])
    return {
        "items": [serialize_task(t, counts.get(t.id, 0)) for t in tasks],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def review_task(
    db: Session,
    task_id: uuid.UUID,
    payload: TaskReviewRequest,
    current_user: User,
) -> dict:
    if current_user.role == UserRole.DEVELOPER:
        raise ForbiddenError("Developers cannot review tasks.")

    task = ensure_task_access(db, task_id, current_user)
    if task.status != TaskStatus.IN_REVIEW:
        raise BadRequestError("Only tasks in IN_REVIEW status can be reviewed.")

    old_status = task.status
    if payload.decision == "APPROVE":
        task.status = TaskStatus.COMPLETED
        action = "REVIEW_APPROVED"
    else:
        task.status = TaskStatus.IN_PROGRESS
        action = "REVIEW_RETURNED"

    db.add(task)
    db.add(
        ActivityLog(
            task_id=task.id,
            project_id=task.project_id,
            user_id=current_user.id,
            action=action,
            old_value=old_status.value,
            new_value=task.status.value,
        )
    )

    if payload.feedback:
        db.add(
            Comment(
                task_id=task.id,
                user_id=current_user.id,
                message=payload.feedback,
            )
        )
        db.add(
            ActivityLog(
                task_id=task.id,
                project_id=task.project_id,
                user_id=current_user.id,
                action="COMMENT_ADDED",
                new_value=payload.feedback[:160],
            )
        )

    db.commit()
    return get_task_detail(db, task.id, current_user)

