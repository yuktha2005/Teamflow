import uuid
from datetime import datetime

from app.schemas.common import OrmSchema
from app.schemas.user import UserSummary


class ActivityLogResponse(OrmSchema):
    id: uuid.UUID
    task_id: uuid.UUID | None
    project_id: uuid.UUID
    user_id: uuid.UUID | None
    action: str
    old_value: str | None
    new_value: str | None
    created_at: datetime
    actor: UserSummary | None = None

