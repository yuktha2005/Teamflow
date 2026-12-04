import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.project import ProjectStatus
from app.models.user import User, UserRole
from app.schemas.activity import ActivityLogResponse
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.project import (
    ProjectCreateRequest,
    ProjectDetailResponse,
    ProjectMemberAddRequest,
    ProjectResponse,
    ProjectUpdateRequest,
)
from app.services import activity_service, project_service

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("", response_model=PaginatedResponse[ProjectResponse])
def list_projects(
    search: str | None = Query(default=None),
    status: ProjectStatus | None = Query(default=None),
    manager_id: uuid.UUID | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return project_service.list_projects(
        db,
        current_user,
        search=search,
        status=status,
        manager_id=manager_id,
        page=page,
        page_size=page_size,
    )


@router.post("", response_model=ProjectDetailResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreateRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return project_service.create_project(db, payload, admin)


@router.get("/{project_id}", response_model=ProjectDetailResponse)
def get_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = project_service.ensure_project_access(db, project_id, current_user)
    return project_service.serialize_project(project, include_members=True)


@router.patch("/{project_id}", response_model=ProjectDetailResponse)
def update_project(
    project_id: uuid.UUID,
    payload: ProjectUpdateRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return project_service.update_project(db, project_id, payload, admin)


@router.delete("/{project_id}", response_model=MessageResponse)
def delete_project(
    project_id: uuid.UUID,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    project_service.delete_project(db, project_id)
    return MessageResponse(message="Project deleted successfully.")


@router.post("/{project_id}/members", response_model=ProjectDetailResponse)
def add_project_members(
    project_id: uuid.UUID,
    payload: ProjectMemberAddRequest,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
    db: Session = Depends(get_db),
):
    return project_service.add_project_members(
        db, project_id, payload.developer_ids, current_user
    )


@router.delete("/{project_id}/members/{user_id}", response_model=ProjectDetailResponse)
def remove_project_member(
    project_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
    db: Session = Depends(get_db),
):
    return project_service.remove_project_member(db, project_id, user_id, current_user)


@router.get("/{project_id}/activity", response_model=list[ActivityLogResponse])
def get_project_activity(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return activity_service.list_project_activity(db, project_id, current_user)

