from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class UserResultSummary(BaseModel):
    id: UUID

    patient_id: UUID | None
    patient_name: str | None

    survey_response_id: UUID
    ai_report_id: UUID

    schedule_type_ids: list[str] = Field(default_factory=list)

    result: dict[str, Any]

    approved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class UserResultRead(UserResultSummary):
    pass