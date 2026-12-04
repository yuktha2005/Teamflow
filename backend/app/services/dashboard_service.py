from datetime import date, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ForbiddenError
from app.models.project import Project
from app.models.project_member import ProjectMember
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User, UserRole
from app.schemas.dashboard import (
    DashboardChartsResponse,
    DashboardSummaryResponse,
    DeveloperWorkloadItem,
    PriorityCountItem,
    ProjectProgressItem,
    StatusCountItem,
    WorkloadResponse,
)
from app.services.project_service import compute_project_pulse
from app.services.task_service import serialize_task


def _scoped_project_filter(current_user: User):
    if current_user.role == UserRole.ADMIN:
        return None
    if current_user.role == UserRole.PROJECT_MANAGER:
        return Project.manager_id == current_user.id
    member_pids = select(ProjectMember.project_id).where(
        ProjectMember.developer_id == current_user.id
    )
    task_pids = select(Task.project_id).where(Task.assigned_to == current_user.id)
    return Project.id.in_(member_pids) | Project.id.in_(task_pids)


def _scoped_task_filter(current_user: User):
    if current_user.role == UserRole.ADMIN:
        return None
    if current_user.role == UserRole.PROJECT_MANAGER:
        pm_pids = select(Project.id).where(Project.manager_id == current_user.id)
        return Task.project_id.in_(pm_pids)
    return Task.assigned_to == current_user.id


def _task_counts_for_scope(db: Session, current_user: User) -> dict:
    today = date.today()
    task_filter = _scoped_task_filter(current_user)

    stmt = select(
        func.count(Task.id).label("total"),
        func.coalesce(
            func.sum(case((Task.status == TaskStatus.PENDING, 1), else_=0)), 0
        ).label("pending"),
        func.coalesce(
            func.sum(case((Task.status == TaskStatus.IN_PROGRESS, 1), else_=0)), 0
        ).label("in_progress"),
        func.coalesce(
            func.sum(case((Task.status == TaskStatus.IN_REVIEW, 1), else_=0)), 0
        ).label("in_review"),
        func.coalesce(
            func.sum(case((Task.status == TaskStatus.COMPLETED, 1), else_=0)), 0
        ).label("completed"),
        func.coalesce(
            func.sum(
                case(
                    (
                        (Task.status != TaskStatus.COMPLETED) & (Task.due_date < today),
                        1,
                    ),
                    else_=0,
                )
            ),
            0,
        ).label("overdue"),
    )
    if task_filter is not None:
        stmt = stmt.where(task_filter)

    row = db.execute(stmt).one()
    total = int(row.total or 0)
    completed = int(row.completed or 0)
    completion_pct = round((completed / total) * 100, 1) if total > 0 else 0.0
    return {
        "total_tasks": total,
        "pending_tasks": int(row.pending or 0),
        "in_progress_tasks": int(row.in_progress or 0),
        "in_review_tasks": int(row.in_review or 0),
        "completed_tasks": completed,
        "overdue_tasks": int(row.overdue or 0),
        "completion_percentage": completion_pct,
    }


def _project_progress_items(db: Session, current_user: User) -> list[ProjectProgressItem]:
    project_filter = _scoped_project_filter(current_user)
    stmt = select(Project).options(joinedload(Project.tasks))
    if project_filter is not None:
        stmt = stmt.where(project_filter)
    projects = list(db.scalars(stmt.order_by(Project.created_at.desc())).unique())

    items: list[ProjectProgressItem] = []
    for project in projects:
        if current_user.role == UserRole.DEVELOPER:
            tasks = [t for t in project.tasks if t.assigned_to == current_user.id]
        else:
            tasks = list(project.tasks)
        pulse = compute_project_pulse(project, tasks)
        items.append(
            ProjectProgressItem(
                project_id=project.id,
                project_name=project.name,
                status=project.status.value,
                total_tasks=pulse.total_tasks,
                completed_tasks=pulse.completed_tasks,
                overdue_tasks=pulse.overdue_tasks,
                completion_percentage=pulse.completion_percentage,
                health_label=pulse.health_label,
            )
        )
    return items


def get_workload_intelligence(db: Session, current_user: User) -> WorkloadResponse:
    if current_user.role == UserRole.DEVELOPER:
        raise ForbiddenError("Workload intelligence is available to Administrators and Project Managers only.")

    today = date.today()
    if current_user.role == UserRole.ADMIN:
        devs = list(
            db.scalars(
                select(User)
                .where(User.role == UserRole.DEVELOPER)
                .order_by(User.full_name.asc())
            )
        )
        task_scope_filter = None
    else:
        pm_project_ids = select(Project.id).where(Project.manager_id == current_user.id)
        member_dev_ids = select(ProjectMember.developer_id).where(
            ProjectMember.project_id.in_(pm_project_ids)
        )
        task_dev_ids = select(Task.assigned_to).where(
            Task.project_id.in_(pm_project_ids),
            Task.assigned_to.is_not(None),
        )
        devs = list(
            db.scalars(
                select(User)
                .where(
                    User.role == UserRole.DEVELOPER,
                    User.id.in_(member_dev_ids) | User.id.in_(task_dev_ids),
                )
                .order_by(User.full_name.asc())
            )
        )
        task_scope_filter = Task.project_id.in_(pm_project_ids)

    dev_ids = [d.id for d in devs]
    stats_by_dev: dict = {}
    if dev_ids:
        agg_stmt = (
            select(
                Task.assigned_to.label("dev_id"),
                func.count(Task.id).label("total"),
                func.coalesce(
                    func.sum(case((Task.status == TaskStatus.PENDING, 1), else_=0)), 0
                ).label("pending"),
                func.coalesce(
                    func.sum(case((Task.status == TaskStatus.IN_PROGRESS, 1), else_=0)), 0
                ).label("in_progress"),
                func.coalesce(
                    func.sum(case((Task.status == TaskStatus.IN_REVIEW, 1), else_=0)), 0
                ).label("in_review"),
                func.coalesce(
                    func.sum(case((Task.status == TaskStatus.COMPLETED, 1), else_=0)), 0
                ).label("completed"),
                func.coalesce(
                    func.sum(
                        case(
                            (
                                (Task.status != TaskStatus.COMPLETED)
                                & (Task.due_date < today),
                                1,
                            ),
                            else_=0,
                        )
                    ),
                    0,
                ).label("overdue"),
            )
            .where(Task.assigned_to.in_(dev_ids))
            .group_by(Task.assigned_to)
        )
        if task_scope_filter is not None:
            agg_stmt = agg_stmt.where(task_scope_filter)
        for row in db.execute(agg_stmt).all():
            stats_by_dev[row.dev_id] = row

    active_counts = []
    for d in devs:
        r = stats_by_dev.get(d.id)
        active = (
            int(r.pending or 0) + int(r.in_progress or 0) + int(r.in_review or 0)
            if r is not None
            else 0
        )
        active_counts.append(active)

    avg_active = round(sum(active_counts) / len(active_counts), 1) if active_counts else 0.0

    items: list[DeveloperWorkloadItem] = []
    overloaded: list[str] = []
    for d in devs:
        r = stats_by_dev.get(d.id)
        total = int(r.total or 0) if r else 0
        pending = int(r.pending or 0) if r else 0
        in_progress = int(r.in_progress or 0) if r else 0
        in_review = int(r.in_review or 0) if r else 0
        completed = int(r.completed or 0) if r else 0
        overdue = int(r.overdue or 0) if r else 0
        pct = round((completed / total) * 100, 1) if total > 0 else 0.0
        active = pending + in_progress + in_review

        if active >= 5 or (avg_active > 0 and active >= avg_active * 1.5 and active >= 3) or overdue >= 2:
            level = "Heavy"
            overloaded.append(d.full_name)
        elif active <= 1:
            level = "Light"
        else:
            level = "Balanced"

        items.append(
            DeveloperWorkloadItem(
                developer_id=d.id,
                full_name=d.full_name,
                email=d.email,
                is_active=d.is_active,
                total_tasks=total,
                pending_tasks=pending,
                in_progress_tasks=in_progress,
                in_review_tasks=in_review,
                completed_tasks=completed,
                overdue_tasks=overdue,
                completion_percentage=pct,
                workload_level=level,
            )
        )

    imbalance_detected = bool(overloaded) or (
        len(active_counts) >= 2 and (max(active_counts) - min(active_counts) >= 3)
    )
    return WorkloadResponse(
        items=items,
        average_active_tasks=avg_active,
        imbalance_detected=imbalance_detected,
        overloaded_developers=overloaded,
    )


def get_dashboard_summary(db: Session, current_user: User) -> DashboardSummaryResponse:
    counts = _task_counts_for_scope(db, current_user)
    today = date.today()
    upcoming_window = today + timedelta(days=7)

    total_users = None
    active_users = None
    total_projects = None
    assigned_projects = None

    if current_user.role == UserRole.ADMIN:
        total_users = db.scalar(select(func.count(User.id))) or 0
        active_users = db.scalar(select(func.count(User.id)).where(User.is_active.is_(True))) or 0
        total_projects = db.scalar(select(func.count(Project.id))) or 0
    elif current_user.role == UserRole.PROJECT_MANAGER:
        assigned_projects = (
            db.scalar(
                select(func.count(Project.id)).where(Project.manager_id == current_user.id)
            )
            or 0
        )

    task_filter = _scoped_task_filter(current_user)
    upcoming_stmt = (
        select(Task)
        .options(
            joinedload(Task.project),
            joinedload(Task.assignee),
            joinedload(Task.creator),
        )
        .where(
            Task.status != TaskStatus.COMPLETED,
            Task.due_date >= today,
            Task.due_date <= upcoming_window,
        )
        .order_by(Task.due_date.asc())
        .limit(6)
    )
    if task_filter is not None:
        upcoming_stmt = upcoming_stmt.where(task_filter)
    upcoming_tasks = list(db.scalars(upcoming_stmt).unique())

    upcoming_count_stmt = select(func.count(Task.id)).where(
        Task.status != TaskStatus.COMPLETED,
        Task.due_date >= today,
        Task.due_date <= upcoming_window,
    )
    if task_filter is not None:
        upcoming_count_stmt = upcoming_count_stmt.where(task_filter)
    upcoming_count = db.scalar(upcoming_count_stmt) or 0

    pulses = _project_progress_items(db, current_user)

    return DashboardSummaryResponse(
        role=current_user.role.value,
        total_users=total_users,
        active_users=active_users,
        total_projects=total_projects,
        assigned_projects=assigned_projects,
        total_tasks=counts["total_tasks"],
        pending_tasks=counts["pending_tasks"],
        in_progress_tasks=counts["in_progress_tasks"],
        in_review_tasks=counts["in_review_tasks"],
        completed_tasks=counts["completed_tasks"],
        overdue_tasks=counts["overdue_tasks"],
        completion_percentage=counts["completion_percentage"],
        upcoming_deadlines_count=int(upcoming_count),
        upcoming_deadlines=[serialize_task(t) for t in upcoming_tasks],
        project_pulses=pulses,
    )


def get_dashboard_charts(db: Session, current_user: User) -> DashboardChartsResponse:
    counts = _task_counts_for_scope(db, current_user)
    tasks_by_status = [
        StatusCountItem(status="PENDING", label="Pending", count=counts["pending_tasks"]),
        StatusCountItem(status="IN_PROGRESS", label="In Progress", count=counts["in_progress_tasks"]),
        StatusCountItem(status="IN_REVIEW", label="In Review", count=counts["in_review_tasks"]),
        StatusCountItem(status="COMPLETED", label="Completed", count=counts["completed_tasks"]),
    ]

    task_filter = _scoped_task_filter(current_user)
    prio_stmt = select(Task.priority, func.count(Task.id)).group_by(Task.priority)
    if task_filter is not None:
        prio_stmt = prio_stmt.where(task_filter)
    prio_map = {row[0]: int(row[1]) for row in db.execute(prio_stmt).all()}

    tasks_by_priority = [
        PriorityCountItem(priority="LOW", label="Low", count=prio_map.get(TaskPriority.LOW, 0)),
        PriorityCountItem(priority="MEDIUM", label="Medium", count=prio_map.get(TaskPriority.MEDIUM, 0)),
        PriorityCountItem(priority="HIGH", label="High", count=prio_map.get(TaskPriority.HIGH, 0)),
        PriorityCountItem(priority="CRITICAL", label="Critical", count=prio_map.get(TaskPriority.CRITICAL, 0)),
    ]

    project_progress = _project_progress_items(db, current_user)

    if current_user.role in {UserRole.ADMIN, UserRole.PROJECT_MANAGER}:
        workload = get_workload_intelligence(db, current_user).items
    else:
        workload = []

    return DashboardChartsResponse(
        tasks_by_status=tasks_by_status,
        tasks_by_priority=tasks_by_priority,
        project_progress=project_progress,
        developer_workload=workload,
    )

