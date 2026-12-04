import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.task import TaskPriority, TaskStatus
from app.schemas.common import OrmSchema
from app.schemas.user import UserSummary


class ProjectBrief(OrmSchema):
    id: uuid.UUID
    name: str
    status: str
    manager_id: uuid.UUID | None = None


class TaskCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    project_id: uuid.UUID
    assigned_to: uuid.UUID
    priority: TaskPriority = TaskPriority.MEDIUM
    start_date: date | None = None
    due_date: date

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Task title must be at least 2 characters.")
        return cleaned

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date is not None and self.due_date < self.start_date:
            raise ValueError("Task due date cannot be earlier than start date.")
        return self


class TaskUpdateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    assigned_to: uuid.UUID | None = None
    priority: TaskPriority | None = None
    start_date: date | None = None
    due_date: date | None = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Task title must be at least 2 characters.")
        return cleaned

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date is not None and self.due_date is not None and self.due_date < self.start_date:
            raise ValueError("Task due date cannot be earlier than start date.")
        return self


class TaskStatusUpdateRequest(BaseModel):
    status: TaskStatus
    comment: str | None = Field(default=None, max_length=2000)

    @field_validator("comment")
    @classmethod
    def clean_comment(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class TaskReviewRequest(BaseModel):
    decision: Literal["APPROVE", "RETURN"]
    feedback: str | None = Field(default=None, max_length=2000)

    @field_validator("feedback")
    @classmethod
    def clean_feedback(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None

    @model_validator(mode="after")
    def require_feedback_on_return(self):
        if self.decision == "RETURN" and not self.feedback:
            raise ValueError("Feedback comment is required when returning a task for revision.")
        return self


class TaskResponse(OrmSchema):
    id: uuid.UUID
    title: str
    description: str | None
    project_id: uuid.UUID
    assigned_to: uuid.UUID | None
    created_by: uuid.UUID | None
    priority: TaskPriority
    status: TaskStatus
    start_date: date | None
    due_date: date
    created_at: datetime
    updated_at: datetime
    is_overdue: bool = False
    project: ProjectBrief | None = None
    assignee: UserSummary | None = None
    creator: UserSummary | None = None
    comment_count: int = 0

