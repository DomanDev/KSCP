from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User
from app.schemas.survey import SurveyResponseRead
from app.services.audit_service import AuditService
from app.services.survey_service import SurveyService

router = APIRouter()


@router.get("/{response_id}", response_model=SurveyResponseRead)
def get_admin_survey_response(
    response_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> SurveyResponseRead:
    response = SurveyService.get_response_by_id(db, response_id)
    if response is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Survey response not found.",
        )

    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_VIEWED_SURVEY_RESPONSE,
        target_type=AuditTargetType.SURVEY_RESPONSE,
        target_id=response.id,
        target_user_id=response.user_id,
        metadata={
            "endpoint": "get_admin_survey_response",
            "success": True,
            "survey_response_id": response.id,
        },
        request=request,
    )
    return response
