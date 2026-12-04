import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.project import ProjectStatus
from app.schemas.common import OrmSchema
from app.schemas.user import UserSummary


class ProjectPulseResponse(BaseModel):
    total_tasks: int
    pending_tasks: int
    in_progress_tasks: int
    in_review_tasks: int
    completed_tasks: int
    overdue_tasks: int
    upcoming_deadlines: int
    critical_tasks: int
    completion_percentage: float
    health_label: Literal["On Track", "At Risk", "Critical"]


class ProjectMemberAddRequest(BaseModel):
    developer_ids: list[uuid.UUID] = Field(..., min_length=1)


class ProjectMemberResponse(OrmSchema):
    id: uuid.UUID
    project_id: uuid.UUID
    developer_id: uuid.UUID
    created_at: datetime
    developer: UserSummary


class ProjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    manager_id: uuid.UUID
    status: ProjectStatus = ProjectStatus.PLANNING
    start_date: date
    end_date: date
    developer_ids: list[uuid.UUID] = Field(default_factory=list)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Project name must be at least 2 characters.")
        return cleaned

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("Project end date cannot be earlier than start date.")
        return self


class ProjectUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    description: str | None = Field(default=None, max_length=4000)
    manager_id: uuid.UUID | None = None
    status: ProjectStatus | None = None
    start_date: date | None = None
    end_date: date | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Project name must be at least 2 characters.")
        return cleaned

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date is not None and self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("Project end date cannot be earlier than start date.")
        return self


class ProjectResponse(OrmSchema):
    id: uuid.UUID
    name: str
    description: str | None
    manager_id: uuid.UUID | None
    status: ProjectStatus
    start_date: date
    end_date: date
    created_by: uuid.UUID | None
    created_at: datetime
    updated_at: datetime
    manager: UserSummary | None = None
    member_count: int = 0
    pulse: ProjectPulseResponse | None = None


class ProjectDetailResponse(ProjectResponse):
    members: list[UserSummary] = Field(default_factory=list)

