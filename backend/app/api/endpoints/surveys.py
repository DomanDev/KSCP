from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_active_user
from app.models.survey import Survey
from app.models.user import User
from app.schemas.survey import SurveyQuestionRead, SurveyRead
from app.services.survey_service import SurveyService

router = APIRouter()


def _to_survey_read(db: Session, survey: Survey) -> SurveyRead:
    questions = SurveyService.get_ordered_questions(db, survey.id)
    return SurveyRead(
        id=survey.id,
        title=survey.title,
        description=survey.description,
        version=survey.version,
        is_active=survey.is_active,
        created_at=survey.created_at,
        updated_at=survey.updated_at,
        questions=[SurveyQuestionRead.model_validate(question) for question in questions],
    )


@router.get("/active", response_model=SurveyRead)
def get_active_survey(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
) -> SurveyRead:
    survey = SurveyService.get_active_survey(db)
    if survey is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active survey not found.",
        )
    return _to_survey_read(db, survey)


@router.get("/{survey_id}", response_model=SurveyRead)
def get_survey(
    survey_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
) -> SurveyRead:
    survey = SurveyService.get_active_survey_by_id(db, survey_id)
    if survey is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active survey not found.",
        )
    return _to_survey_read(db, survey)
