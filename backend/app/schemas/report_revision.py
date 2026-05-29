from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.models.report_revision import ReportRevisionStatus


class ReportRevisionCreate(BaseModel):
    revised_result: dict[str, Any] | None = None
    revision_note: str | None = None


class ReportRevisionUpdate(BaseModel):
    revised_result: dict[str, Any] | None = None
    revision_note: str | None = None
    review_status: ReportRevisionStatus | None = None


class ReportRevisionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    ai_report_id: UUID
    survey_response_id: UUID
    user_id: UUID
    review_status: ReportRevisionStatus
    reviewed_by: UUID | None
    approved_by: UUID | None
    reviewed_at: datetime | None
    approved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ReportRevisionRead(ReportRevisionSummary):
    revised_result: dict[str, Any] | None
    revision_note: str | None
