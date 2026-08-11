from datetime import datetime
from uuid import UUID
from typing import List
from pydantic import BaseModel, ConfigDict
from app.models.ai_request import AIRequestStatus
from app.schemas.ai_report import AIReportAdminDetail

# 1. 클라이언트 요청용 스키마 추가
class AIRequestCreate(BaseModel):
    schedule_type_ids: List[str]

class AIRequestRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    survey_response_id: UUID
    ai_report_id: UUID
    status: AIRequestStatus
    schedule_type_ids: List[str] # 유형 배열 필드 포함
    approved_by: UUID | None
    approved_at: datetime | None
    created_at: datetime

class AIApproveAndGenerateRead(BaseModel):
    ai_request: AIRequestRead
    ai_report: AIReportAdminDetail