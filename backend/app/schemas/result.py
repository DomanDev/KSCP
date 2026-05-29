from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class UserResultSummary(BaseModel):
    id: UUID
    survey_response_id: UUID
    ai_report_id: UUID
    result: dict[str, Any]
    approved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class UserResultRead(UserResultSummary):
    pass
