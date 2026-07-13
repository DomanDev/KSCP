from uuid import UUID
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.ai_report import AIReportGenerationStatus
from app.models.user import User
from app.schemas.ai_report import AIApprovalAdminSummary
from app.services.ai_approval_service import AIApprovalService
from app.models.ai_request import AIRequestStatus

router = APIRouter()

@router.get("", response_model=list[AIApprovalAdminSummary])
def list_ai_approval_items(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    generation_status: AIReportGenerationStatus | None = None,
    status: AIRequestStatus | None = None,
    user_id: UUID | None = None,
    survey_response_id: UUID | None = None,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[AIApprovalAdminSummary]:
    return AIApprovalService.list_approval_items(
        db,
        skip=skip,
        limit=limit,
        generation_status=generation_status,
        status=status,
        user_id=user_id,
        survey_response_id=survey_response_id,
    )