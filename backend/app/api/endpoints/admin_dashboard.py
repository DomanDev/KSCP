from fastapi import (
    APIRouter,
    Depends,
)
from sqlalchemy.orm import Session

from app.api.deps import (
    get_db,
    require_admin,
)
from app.models.user import User
from app.schemas.admin_dashboard import (
    AdminDashboardSummary,
)
from app.services.admin_dashboard_service import (
    AdminDashboardService,
)


router = APIRouter()


@router.get(
    "/summary",
    response_model=(
        AdminDashboardSummary
    ),
)
def get_admin_dashboard_summary(
    db: Session = Depends(get_db),
    _current_admin: User = Depends(
        require_admin
    ),
) -> AdminDashboardSummary:
    return (
        AdminDashboardService
        .get_summary(db)
    )