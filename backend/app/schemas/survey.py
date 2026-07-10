from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.models.survey import SurveyQuestionType, SurveyResponseStatus


class SurveyQuestionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    survey_id: UUID
    question_key: str
    question_text: str
    question_type: SurveyQuestionType
    options: dict[str, Any] | list[Any] | None
    is_required: bool
    display_order: int
    created_at: datetime
    updated_at: datetime


class SurveySummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str | None
    version: int
    is_active: bool
    created_at: datetime
    updated_at: datetime


class SurveyRead(SurveySummary):
    questions: list[SurveyQuestionRead]


class SurveyResponseCreate(BaseModel):
    survey_id: UUID
    patient_id: UUID | None = None
    answers: dict[str, Any]


class SurveyResponseSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    survey_id: UUID
    patient_id: UUID | None
    status: SurveyResponseStatus
    submitted_at: datetime | None
    created_at: datetime
    updated_at: datetime


class SurveyResponseRead(SurveyResponseSummary):
    answers: dict[str, Any]
