import uuid
from datetime import date

from pydantic import BaseModel

from app.schemas.project import ProjectPulseResponse
from app.schemas.task import TaskResponse


class StatusCountItem(BaseModel):
    status: str
    label: str
    count: int


class PriorityCountItem(BaseModel):
    priority: str
    label: str
    count: int


class ProjectProgressItem(BaseModel):
    project_id: uuid.UUID
    project_name: str
    status: str
    total_tasks: int
    completed_tasks: int
    overdue_tasks: int
    completion_percentage: float
    health_label: str


class DeveloperWorkloadItem(BaseModel):
    developer_id: uuid.UUID
    full_name: str
    email: str
    is_active: bool
    total_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    in_review_tasks: int
    completed_tasks: int
    overdue_tasks: int
    completion_percentage: float
    workload_level: str


class DashboardSummaryResponse(BaseModel):
    role: str
    total_users: int | None = None
    active_users: int | None = None
    total_projects: int | None = None
    assigned_projects: int | None = None
    total_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    in_review_tasks: int
    completed_tasks: int
    overdue_tasks: int
    completion_percentage: float
    upcoming_deadlines_count: int = 0
    upcoming_deadlines: list[TaskResponse] = []
    project_pulses: list[ProjectProgressItem] = []


class DashboardChartsResponse(BaseModel):
    tasks_by_status: list[StatusCountItem]
    tasks_by_priority: list[PriorityCountItem]
    project_progress: list[ProjectProgressItem]
    developer_workload: list[DeveloperWorkloadItem]


class WorkloadResponse(BaseModel):
    items: list[DeveloperWorkloadItem]
    average_active_tasks: float
    imbalance_detected: bool
    overloaded_developers: list[str]

