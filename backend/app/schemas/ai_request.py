from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.models.ai_request import AIRequestStatus
from app.schemas.ai_report import AIReportAdminDetail


class AIRequestRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    survey_response_id: UUID
    ai_report_id: UUID
    status: AIRequestStatus

    approved_by: UUID | None
    approved_at: datetime | None
    created_at: datetime

class AIApproveAndGenerateRead(BaseModel):
    ai_request: AIRequestRead
    ai_report: AIReportAdminDetail