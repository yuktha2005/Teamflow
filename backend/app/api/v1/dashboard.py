from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.dependencies.auth import get_current_user, require_roles
from app.models.user import User, UserRole
from app.schemas.dashboard import (
    DashboardChartsResponse,
    DashboardSummaryResponse,
    WorkloadResponse,
)
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_dashboard_summary(db, current_user)


@router.get("/charts", response_model=DashboardChartsResponse)
def get_charts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_dashboard_charts(db, current_user)


@router.get("/workload", response_model=WorkloadResponse)
def get_workload(
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)),
    db: Session = Depends(get_db),
):
    return dashboard_service.get_workload_intelligence(db, current_user)

