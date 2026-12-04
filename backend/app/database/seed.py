"""Idempotent database bootstrap and optional demo data seeder."""

import argparse
from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models.activity_log import ActivityLog
from app.models.comment import Comment
from app.models.project import Project, ProjectStatus
from app.models.project_member import ProjectMember
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User, UserRole


def ensure_seed_admin(db: Session) -> User | None:
    """Create the initial Admin account from environment variables if it does not exist."""
    settings = get_settings()
    if not settings.SEED_ADMIN_EMAIL or not settings.SEED_ADMIN_PASSWORD:
        return None

    email = settings.SEED_ADMIN_EMAIL.strip().lower()
    existing = db.scalar(select(User).where(User.email == email))
    if existing is not None:
        return existing

    admin = User(
        full_name=settings.SEED_ADMIN_NAME,
        email=email,
        password_hash=hash_password(settings.SEED_ADMIN_PASSWORD),
        role=UserRole.ADMIN,
        is_active=True,
    )
    db.add(admin)
    db.commit()
    db.refresh(admin)
    return admin


def seed_demo_data(db: Session) -> None:
    """Populate realistic multi-role demo data idempotently for local evaluation."""
    admin = ensure_seed_admin(db)
    if admin is None:
        raise RuntimeError("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be configured.")

    def get_or_create_user(full_name: str, email: str, role: UserRole) -> User:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            user = User(
                full_name=full_name,
                email=email,
                password_hash=hash_password("TeamFlow123!"),
                role=role,
                is_active=True,
            )
            db.add(user)
            db.flush()
        return user

    pm1 = get_or_create_user("Priya Sharma", "priya.pm@teamflow.app", UserRole.PROJECT_MANAGER)
    pm2 = get_or_create_user("Marcus Chen", "marcus.pm@teamflow.app", UserRole.PROJECT_MANAGER)
    dev1 = get_or_create_user("Aarav Patel", "aarav.dev@teamflow.app", UserRole.DEVELOPER)
    dev2 = get_or_create_user("Elena Rostova", "elena.dev@teamflow.app", UserRole.DEVELOPER)
    dev3 = get_or_create_user("Liam O'Connor", "liam.dev@teamflow.app", UserRole.DEVELOPER)
    db.commit()

    # Check if projects already exist
    existing_project = db.scalar(select(Project).limit(1))
    if existing_project is not None:
        return

    today = date.today()
    p1 = Project(
        name="Customer Portal Revamp",
        description="Modernize customer self-service billing, SSO onboarding, and analytics.",
        manager_id=pm1.id,
        status=ProjectStatus.ACTIVE,
        start_date=today - timedelta(days=20),
        end_date=today + timedelta(days=25),
        created_by=admin.id,
    )
    p2 = Project(
        name="Internal Observability Suite",
        description="Centralized telemetry pipeline, SLA alerting, and trace dashboards.",
        manager_id=pm1.id,
        status=ProjectStatus.ACTIVE,
        start_date=today - timedelta(days=12),
        end_date=today + timedelta(days=5),
        created_by=admin.id,
    )
    p3 = Project(
        name="Mobile Offline Sync Engine",
        description="Background queue synchronization and conflict resolution for field agents.",
        manager_id=pm2.id,
        status=ProjectStatus.PLANNING,
        start_date=today - timedelta(days=5),
        end_date=today + timedelta(days=40),
        created_by=admin.id,
    )
    db.add_all([p1, p2, p3])
    db.flush()

    members = [
        ProjectMember(project_id=p1.id, developer_id=dev1.id),
        ProjectMember(project_id=p1.id, developer_id=dev2.id),
        ProjectMember(project_id=p2.id, developer_id=dev1.id),
        ProjectMember(project_id=p2.id, developer_id=dev3.id),
        ProjectMember(project_id=p3.id, developer_id=dev2.id),
        ProjectMember(project_id=p3.id, developer_id=dev3.id),
    ]
    db.add_all(members)
    db.flush()

    tasks = [
        Task(
            title="Implement OAuth2 PKCE login flow",
            description="Integrate OIDC login with session cookies and refresh rotation.",
            project_id=p1.id,
            assigned_to=dev1.id,
            created_by=pm1.id,
            priority=TaskPriority.HIGH,
            status=TaskStatus.COMPLETED,
            start_date=today - timedelta(days=18),
            due_date=today - timedelta(days=6),
        ),
        Task(
            title="Build invoice PDF export service",
            description="Generate signed PDFs with line-item tax breakdown.",
            project_id=p1.id,
            assigned_to=dev1.id,
            created_by=pm1.id,
            priority=TaskPriority.MEDIUM,
            status=TaskStatus.IN_REVIEW,
            start_date=today - timedelta(days=7),
            due_date=today + timedelta(days=2),
        ),
        Task(
            title="Design usage quota warning banner",
            description="Show proactive threshold alerts when workspace usage hits 85%.",
            project_id=p1.id,
            assigned_to=dev2.id,
            created_by=pm1.id,
            priority=TaskPriority.LOW,
            status=TaskStatus.IN_PROGRESS,
            start_date=today - timedelta(days=4),
            due_date=today + timedelta(days=6),
        ),
        Task(
            title="Migrate billing webhooks to idempotent worker",
            description="Ensure Stripe webhook retries do not double-credit accounts.",
            project_id=p1.id,
            assigned_to=dev2.id,
            created_by=pm1.id,
            priority=TaskPriority.CRITICAL,
            status=TaskStatus.PENDING,
            start_date=today - timedelta(days=2),
            due_date=today + timedelta(days=1),
        ),
        Task(
            title="Configure Prometheus scrape targets",
            description="Expose FastAPI metrics endpoint and configure alert rules.",
            project_id=p2.id,
            assigned_to=dev1.id,
            created_by=pm1.id,
            priority=TaskPriority.CRITICAL,
            status=TaskStatus.IN_PROGRESS,
            start_date=today - timedelta(days=10),
            due_date=today - timedelta(days=2),  # Overdue
        ),
        Task(
            title="Build P95 latency heatmap endpoint",
            description="Aggregate hourly P95 latency buckets from trace logs.",
            project_id=p2.id,
            assigned_to=dev3.id,
            created_by=pm1.id,
            priority=TaskPriority.HIGH,
            status=TaskStatus.IN_REVIEW,
            start_date=today - timedelta(days=8),
            due_date=today - timedelta(days=1),  # Overdue
        ),
        Task(
            title="Draft local IndexedDB schema for offline queue",
            description="Define versioned stores and optimistic mutation records.",
            project_id=p3.id,
            assigned_to=dev2.id,
            created_by=pm2.id,
            priority=TaskPriority.MEDIUM,
            status=TaskStatus.COMPLETED,
            start_date=today - timedelta(days=5),
            due_date=today + timedelta(days=3),
        ),
        Task(
            title="Implement exponential backoff retry scheduler",
            description="Queue failed mutations and replay sequentially on reconnect.",
            project_id=p3.id,
            assigned_to=dev3.id,
            created_by=pm2.id,
            priority=TaskPriority.HIGH,
            status=TaskStatus.PENDING,
            start_date=today,
            due_date=today + timedelta(days=10),
        ),
    ]
    db.add_all(tasks)
    db.flush()

    for t in tasks:
        db.add(
            ActivityLog(
                task_id=t.id,
                project_id=t.project_id,
                user_id=t.created_by,
                action="TASK_CREATED",
                new_value=t.title,
            )
        )
    db.add(
        Comment(
            task_id=tasks[1].id,
            user_id=dev1.id,
            message="Completed PDF generation and verified multi-currency tax rounding. Ready for review.",
        )
    )
    db.add(
        ActivityLog(
            task_id=tasks[1].id,
            project_id=p1.id,
            user_id=dev1.id,
            action="SUBMITTED_FOR_REVIEW",
            old_value="IN_PROGRESS",
            new_value="IN_REVIEW",
        )
    )
    db.add(
        Comment(
            task_id=tasks[5].id,
            user_id=dev3.id,
            message="Endpoint implemented with composite time-bucket query. Submitted for PM check.",
        )
    )
    db.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="TeamFlow database seeder")
    parser.add_argument("--demo", action="store_true", help="Seed sample projects, users, and tasks")
    args = parser.parse_args()

    db = SessionLocal()
    try:
        if args.demo:
            seed_demo_data(db)
            print("Admin and demo data seeded successfully.")
        else:
            admin = ensure_seed_admin(db)
            if admin:
                print(f"Seed admin verified: {admin.email}")
            else:
                print("Skipped admin seed: SEED_ADMIN_EMAIL/SEED_ADMIN_PASSWORD not set.")
    finally:
        db.close()


if __name__ == "__main__":
    main()

