from datetime import date, datetime
from enum import Enum
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.ai_report import AIReportGenerationStatus


AI_REPORT_OUTPUT_FORMAT = "structured_care_report_v1"


class AIReportRiskLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    UNKNOWN = "unknown"

# 타임라인 스키마 정의 (필요시 수정)
class TaskItem(BaseModel):
    time: str = Field(..., description="시간대 (예: 08:00–09:00)")
    category: str = Field(..., description="카테고리 (예: 식사 · 영양, 신체 보조)")
    title: str = Field(..., description="일정 제목 (예: 아침 식사 보조)")
    detail: str = Field(..., description="간병인이 수행할 구체적인 행동 내용 기술")
    reason: str = Field(..., description="필수 행동 요령 및 꿀팁 기술")
    priority: str = Field(..., description="필수, 권장, 선택 중 하나")

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value: str) -> str:
        if value not in ["필수", "권장", "선택"]:
            raise ValueError("priority 값은 '필수', '권장', '선택' 중 하나여야 합니다.")
        return value

class DaySchedule(BaseModel):
    day: str = Field(..., description="요일 (월요일~일요일)")
    tasks: list[TaskItem] = Field(default_factory=list)

class VipPlanSection(BaseModel):
    title: str = Field(default="Premium Home Caregiver Guide & Plan")
    subtitle: str = Field(default="어르신 전담 간병인을 위한 VIP 돌봄 계획서")
    clinicalPurpose: list[str] = Field(default_factory=list, description="방향성 문장 리스트")
    keyCareRisks: list[str] = Field(default_factory=list, description="리스크 문장 리스트")
    behavioralInterventions: list[str] = Field(default_factory=list, description="배회, 야간 각성 등 문제 행동 발생 시 구체적인 대처 가이드라인 문장 리스트")
    environmentalSafetyGuides: list[str] = Field(default_factory=list, description="문턱, 계단 등 주거 환경별 낙상 및 안전 사고 방지 수칙 리스트")
    emergencyProtocol: dict[str, Any] = Field(default_factory=dict, description="지정 이송 병원 및 119 권한에 따른 초동 비상 연락 매뉴얼")

# OpenAI의 최종 Output이 아래 형태의 JSON만 리턴하도록 강제
class AIReportOutput(BaseModel):
    format: str = AI_REPORT_OUTPUT_FORMAT
    weeklySchedule: list[DaySchedule] = Field(..., description="7일간의 요일별 요양 상세 스케줄")
    vipPlan: VipPlanSection = Field(..., description="간병인을 위한 VIP 돌봄 계획서 요약 정보")

    @field_validator("format")
    @classmethod
    def validate_format(cls, value: str) -> str:
        if value != AI_REPORT_OUTPUT_FORMAT:
            raise ValueError("Unsupported AI report output format.")
        return value

    @field_validator("weeklySchedule")
    @classmethod
    def validate_seven_days(cls, value: list[DaySchedule]) -> list[DaySchedule]:
        if len(value) != 7:
            raise ValueError("weeklySchedule 배열에는 7일간의 데이터가 완벽히 채워져 있어야 합니다.")
        return value


class AIProviderTokenUsage(BaseModel):
    prompt_tokens: int | None = Field(default=None, ge=0)
    completion_tokens: int | None = Field(default=None, ge=0)
    total_tokens: int | None = Field(default=None, ge=0)

    model_config = ConfigDict(extra="allow")


class AIReportAdminRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    survey_response_id: UUID
    user_id: UUID
    provider: str
    model_name: str | None
    prompt_version: str
    generation_status: AIReportGenerationStatus
    prompt_input_summary: dict[str, Any] | None
    created_at: datetime
    updated_at: datetime


class AIReportAdminSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    survey_response_id: UUID
    user_id: UUID
    provider: str
    model_name: str | None
    prompt_version: str
    generation_status: AIReportGenerationStatus
    created_at: datetime
    updated_at: datetime
    generated_at: datetime | None


class AIReportAdminDetail(AIReportAdminSummary):
    prompt_input_summary: dict[str, Any] | None
    original_result: dict[str, Any] | None
    error_message: str | None
    token_usage: dict[str, Any] | None


class AIApprovalAdminSummary(BaseModel):
    id: UUID
    survey_response_id: UUID
    user_id: UUID
    patient_id: UUID | None
    patient_name: str | None
    patient_gender: str | None
    patient_birth_date: date | None = None
    patient_age: int | None
    cognitive_status: str | None
    score: int | None
    answer_count: int
    generation_status: AIReportGenerationStatus
    review_status: str | None
    latest_revision_id: UUID | None
    has_revision: bool
    created_at: datetime
    updated_at: datetime
    generated_at: datetime | None
    approved_at: datetime | None
