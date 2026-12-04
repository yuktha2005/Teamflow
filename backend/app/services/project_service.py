import math
import uuid
from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.models.activity_log import ActivityLog
from app.models.project import Project, ProjectStatus
from app.models.project_member import ProjectMember
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User, UserRole
from app.schemas.project import (
    ProjectCreateRequest,
    ProjectPulseResponse,
    ProjectUpdateRequest,
)


def compute_project_pulse(project: Project, tasks: list[Task]) -> ProjectPulseResponse:
    """Compute real-time health metrics and deterministic health label for a project."""
    today = date.today()
    upcoming_window = today + timedelta(days=3)

    total = len(tasks)
    pending = 0
    in_progress = 0
    in_review = 0
    completed = 0
    overdue = 0
    upcoming = 0
    critical = 0

    for t in tasks:
        if t.status == TaskStatus.PENDING:
            pending += 1
        elif t.status == TaskStatus.IN_PROGRESS:
            in_progress += 1
        elif t.status == TaskStatus.IN_REVIEW:
            in_review += 1
        elif t.status == TaskStatus.COMPLETED:
            completed += 1

        if t.status != TaskStatus.COMPLETED:
            if t.due_date < today:
                overdue += 1
            elif today <= t.due_date <= upcoming_window:
                upcoming += 1
            if t.priority == TaskPriority.CRITICAL:
                critical += 1

    completion_pct = round((completed / total) * 100, 1) if total > 0 else 0.0

    past_project_deadline = project.end_date < today and project.status != ProjectStatus.COMPLETED
    approaching_deadline_low_progress = (
        project.status != ProjectStatus.COMPLETED
        and project.end_date <= today + timedelta(days=7)
        and total > 0
        and completion_pct < 70.0
    )

    if (
        overdue >= 2
        or (total > 0 and (overdue / total) > 0.25)
        or past_project_deadline
        or (critical > 0 and overdue > 0)
    ):
        health_label = "Critical"
    elif overdue == 1 or critical >= 2 or approaching_deadline_low_progress:
        health_label = "At Risk"
    else:
        health_label = "On Track"

    return ProjectPulseResponse(
        total_tasks=total,
        pending_tasks=pending,
        in_progress_tasks=in_progress,
        in_review_tasks=in_review,
        completed_tasks=completed,
        overdue_tasks=overdue,
        upcoming_deadlines=upcoming,
        critical_tasks=critical,
        completion_percentage=completion_pct,
        health_label=health_label,
    )


def _validate_manager(db: Session, manager_id: uuid.UUID) -> User:
    manager = db.get(User, manager_id)
    if manager is None:
        raise BadRequestError("Assigned project manager does not exist.")
    if not manager.is_active:
        raise BadRequestError("Assigned project manager account is inactive.")
    if manager.role != UserRole.PROJECT_MANAGER:
        raise BadRequestError("Assigned project manager must have the PROJECT_MANAGER role.")
    return manager


def _validate_developers(db: Session, developer_ids: list[uuid.UUID]) -> list[User]:
    if not developer_ids:
        return []
    unique_ids = list(dict.fromkeys(developer_ids))
    users = list(db.scalars(select(User).where(User.id.in_(unique_ids))))
    if len(users) != len(unique_ids):
        raise BadRequestError("One or more selected developers do not exist.")
    for u in users:
        if not u.is_active:
            raise BadRequestError(f"Developer '{u.full_name}' is inactive.")
        if u.role != UserRole.DEVELOPER:
            raise BadRequestError(f"User '{u.full_name}' does not have the DEVELOPER role.")
    return users


def ensure_project_access(db: Session, project_id: uuid.UUID, current_user: User) -> Project:
    """Fetch a project and enforce role-based access rules."""
    project = db.scalar(
        select(Project)
        .options(
            joinedload(Project.manager),
            joinedload(Project.members).joinedload(ProjectMember.developer),
            joinedload(Project.tasks),
        )
        .where(Project.id == project_id)
    )
    if project is None:
        raise NotFoundError("Project not found.")

    if current_user.role == UserRole.ADMIN:
        return project

    if current_user.role == UserRole.PROJECT_MANAGER:
        if project.manager_id != current_user.id:
            raise ForbiddenError("You do not have access to this project.")
        return project

    # DEVELOPER: allowed only if member of the project or assigned a task in it
    is_member = any(m.developer_id == current_user.id for m in project.members)
    has_task = any(t.assigned_to == current_user.id for t in project.tasks)
    if not is_member and not has_task:
        raise ForbiddenError("You do not have access to this project.")
    return project


def serialize_project(project: Project, include_members: bool = False) -> dict:
    pulse = compute_project_pulse(project, list(project.tasks))
    data = {
        "id": project.id,
        "name": project.name,
        "description": project.description,
        "manager_id": project.manager_id,
        "status": project.status,
        "start_date": project.start_date,
        "end_date": project.end_date,
        "created_by": project.created_by,
        "created_at": project.created_at,
        "updated_at": project.updated_at,
        "manager": project.manager,
        "member_count": len(project.members),
        "pulse": pulse,
    }
    if include_members:
        data["members"] = [m.developer for m in project.members if m.developer is not None]
    return data


def list_projects(
    db: Session,
    current_user: User,
    *,
    search: str | None = None,
    status: ProjectStatus | None = None,
    manager_id: uuid.UUID | None = None,
    page: int = 1,
    page_size: int = 12,
) -> dict:
    filters = []
    if search:
        filters.append(Project.name.ilike(f"%{search.strip()}%"))
    if status is not None:
        filters.append(Project.status == status)
    if manager_id is not None:
        filters.append(Project.manager_id == manager_id)

    if current_user.role == UserRole.PROJECT_MANAGER:
        filters.append(Project.manager_id == current_user.id)
    elif current_user.role == UserRole.DEVELOPER:
        member_project_ids = select(ProjectMember.project_id).where(
            ProjectMember.developer_id == current_user.id
        )
        task_project_ids = select(Task.project_id).where(Task.assigned_to == current_user.id)
        filters.append(
            Project.id.in_(member_project_ids) | Project.id.in_(task_project_ids)
        )

    count_stmt = select(func.count(Project.id))
    query_stmt = (
        select(Project)
        .options(
            joinedload(Project.manager),
            joinedload(Project.members),
            joinedload(Project.tasks),
        )
    )
    if filters:
        count_stmt = count_stmt.where(*filters)
        query_stmt = query_stmt.where(*filters)

    total = db.scalar(count_stmt) or 0
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1

    projects = list(
        db.scalars(
            query_stmt.order_by(Project.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).unique()
    )

    return {
        "items": [serialize_project(p, include_members=False) for p in projects],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }


def create_project(db: Session, payload: ProjectCreateRequest, current_user: User) -> dict:
    _validate_manager(db, payload.manager_id)
    developers = _validate_developers(db, payload.developer_ids)

    project = Project(
        name=payload.name,
        description=payload.description,
        manager_id=payload.manager_id,
        status=payload.status,
        start_date=payload.start_date,
        end_date=payload.end_date,
        created_by=current_user.id,
    )
    db.add(project)
    db.flush()

    for dev in developers:
        db.add(ProjectMember(project_id=project.id, developer_id=dev.id))

    db.add(
        ActivityLog(
            project_id=project.id,
            task_id=None,
            user_id=current_user.id,
            action="PROJECT_CREATED",
            new_value=project.name,
        )
    )

    db.commit()
    loaded = ensure_project_access(db, project.id, current_user)
    return serialize_project(loaded, include_members=True)


def update_project(
    db: Session,
    project_id: uuid.UUID,
    payload: ProjectUpdateRequest,
    current_user: User,
) -> dict:
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError("Project not found.")

    if payload.manager_id is not None:
        _validate_manager(db, payload.manager_id)
        project.manager_id = payload.manager_id

    if payload.name is not None:
        project.name = payload.name
    if payload.description is not None:
        project.description = payload.description
    if payload.status is not None:
        project.status = payload.status

    new_start = payload.start_date if payload.start_date is not None else project.start_date
    new_end = payload.end_date if payload.end_date is not None else project.end_date
    if new_end < new_start:
        raise BadRequestError("Project end date cannot be earlier than start date.")
    project.start_date = new_start
    project.end_date = new_end

    db.add(project)
    db.commit()
    loaded = ensure_project_access(db, project.id, current_user)
    return serialize_project(loaded, include_members=True)


def delete_project(db: Session, project_id: uuid.UUID) -> None:
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError("Project not found.")
    db.delete(project)
    db.commit()


def add_project_members(
    db: Session,
    project_id: uuid.UUID,
    developer_ids: list[uuid.UUID],
    current_user: User,
) -> dict:
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError("Project not found.")

    if current_user.role == UserRole.PROJECT_MANAGER and project.manager_id != current_user.id:
        raise ForbiddenError("You can only manage members of your assigned projects.")

    developers = _validate_developers(db, developer_ids)
    existing_ids = set(
        db.scalars(
            select(ProjectMember.developer_id).where(ProjectMember.project_id == project_id)
        )
    )

    added_names: list[str] = []
    for dev in developers:
        if dev.id not in existing_ids:
            db.add(ProjectMember(project_id=project_id, developer_id=dev.id))
            added_names.append(dev.full_name)

    if added_names:
        db.add(
            ActivityLog(
                project_id=project_id,
                task_id=None,
                user_id=current_user.id,
                action="MEMBERS_ADDED",
                new_value=", ".join(added_names),
            )
        )

    db.commit()
    loaded = ensure_project_access(db, project_id, current_user)
    return serialize_project(loaded, include_members=True)


def remove_project_member(
    db: Session,
    project_id: uuid.UUID,
    developer_id: uuid.UUID,
    current_user: User,
) -> dict:
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError("Project not found.")

    if current_user.role == UserRole.PROJECT_MANAGER and project.manager_id != current_user.id:
        raise ForbiddenError("You can only manage members of your assigned projects.")

    membership = db.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.developer_id == developer_id,
        )
    )
    if membership is None:
        raise NotFoundError("Developer is not a member of this project.")

    active_tasks_count = db.scalar(
        select(func.count(Task.id)).where(
            Task.project_id == project_id,
            Task.assigned_to == developer_id,
            Task.status != TaskStatus.COMPLETED,
        )
    ) or 0
    if active_tasks_count > 0:
        raise ConflictError(
            "Cannot remove developer who still has active tasks in this project. Reassign their tasks first."
        )

    db.delete(membership)
    db.commit()
    loaded = ensure_project_access(db, project_id, current_user)
    return serialize_project(loaded, include_members=True)

