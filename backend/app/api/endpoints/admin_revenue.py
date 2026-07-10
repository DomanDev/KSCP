from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.schemas.revenue import RevenueRead
from app.services.revenue_service import RevenueService

router = APIRouter()


@router.get("", response_model=RevenueRead)
def get_admin_revenue(
    period_start: date | None = Query(default=None),
    period_end: date | None = Query(default=None),
    granularity: str = Query(default="month"),
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> RevenueRead:
    try:
        return RevenueService.get_admin_revenue(
            db,
            period_start=period_start,
            period_end=period_end,
            granularity=granularity,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
