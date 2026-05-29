from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_active_user
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User
from app.schemas.survey import (
    SurveyResponseCreate,
    SurveyResponseRead,
    SurveyResponseSummary,
)
from app.services.audit_service import AuditService
from app.services.survey_service import SurveyService

router = APIRouter()


@router.post("", response_model=SurveyResponseRead, status_code=status.HTTP_201_CREATED)
def submit_survey_response(
    response_in: SurveyResponseCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
) -> SurveyResponseRead:
    survey = SurveyService.get_active_survey_by_id(db, response_in.survey_id)
    if survey is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active survey not found.",
        )

    questions = SurveyService.get_ordered_questions(db, survey.id)
    validation_errors = SurveyService.validate_answers(questions, response_in.answers)
    if validation_errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": "Invalid survey answers.", "errors": validation_errors},
        )

    response = SurveyService.create_response(db, current_user, response_in)
    db.commit()
    db.refresh(response)
    AuditService.create_audit_log(
        db,
        actor_user_id=current_user.id,
        actor_role=AuditActorRole.USER,
        action=AuditLogAction.SURVEY_RESPONSE_SUBMITTED,
        target_type=AuditTargetType.SURVEY_RESPONSE,
        target_id=response.id,
        target_user_id=current_user.id,
        metadata={
            "endpoint": "submit_survey_response",
            "success": True,
            "survey_response_id": response.id,
            "count": len(response_in.answers),
        },
        request=request,
    )
    return SurveyResponseRead.model_validate(response)


@router.get("/me", response_model=list[SurveyResponseSummary])
def get_my_survey_responses(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
) -> list[SurveyResponseSummary]:
    responses = SurveyService.get_my_responses(db, current_user)
    return [SurveyResponseSummary.model_validate(response) for response in responses]


@router.get("/{response_id}", response_model=SurveyResponseRead)
def get_my_survey_response(
    response_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
) -> SurveyResponseRead:
    response = SurveyService.get_my_response_by_id(db, current_user, response_id)
    if response is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Survey response not found.",
        )
    return SurveyResponseRead.model_validate(response)
