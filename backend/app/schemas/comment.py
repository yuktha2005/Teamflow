import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.schemas.common import OrmSchema
from app.schemas.user import UserSummary


class CommentCreateRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=3000)

    @field_validator("message")
    @classmethod
    def clean_message(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Comment message cannot be empty.")
        return cleaned


class CommentResponse(OrmSchema):
    id: uuid.UUID
    task_id: uuid.UUID
    user_id: uuid.UUID
    message: str
    created_at: datetime
    updated_at: datetime
    author: UserSummary | None = None

