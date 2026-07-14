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

class AIReportOutput(BaseModel):
    format: str = AI_REPORT_OUTPUT_FORMAT
    summary: str = Field(
        ...,
        min_length=1,
        max_length=2000,
    )
    risk_level: AIReportRiskLevel
    care_needs: dict[str, Any] = Field(default_factory=dict)
    recommendations: list[str] = Field(
        default_factory=list,
        max_length=20,
    )
    next_steps: list[str] = Field(
        default_factory=list,
        max_length=20,
    )
    disclaimer: str = Field(
        ...,
        min_length=1,
        max_length=1000,
    )

    @field_validator("format")
    @classmethod
    def validate_format(cls, value: str) -> str:
        if value != AI_REPORT_OUTPUT_FORMAT:
            raise ValueError(
                "Unsupported AI report output format."
            )
        return value

    @field_validator("recommendations", "next_steps")
    @classmethod
    def validate_string_list(
        cls,
        value: list[str],
    ) -> list[str]:
        for item in value:
            if not item.strip():
                raise ValueError(
                    "List items must not be empty."
                )

            if len(item) > 1000:
                raise ValueError(
                    "List items are too long."
                )

        return value

    @field_validator("disclaimer")
    @classmethod
    def validate_disclaimer(cls, value: str) -> str:
        lowered = value.lower()

        if (
            "ai" not in lowered
            or "admin" not in lowered
            or "review" not in lowered
        ):
            raise ValueError(
                "Disclaimer must state that "
                "AI output requires admin review."
            )

        return value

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

class CareRiskItem(BaseModel):
    risk_factor: str = Field(..., description="예상되는 위험 요소 (예: 야간 낙상, 식사 시 삼킴 장애)")
    trigger_condition: str = Field(..., description="위험이 발생하는 원인 또는 환경 (예: 안방 문턱, 야간 배뇨 루틴)")
    prevention_guide: str = Field(..., description="간병인이 반드시 지켜야 할 예방 수칙")

class EmergencyProtocolSection(BaseModel):
    designated_hospital: str = Field(..., description="지정 이송 병원 정보 및 연락처")
    first_action: str = Field(..., description="119 호출 권한 및 보호자 즉시 연락 우선순위 매뉴얼")
    crucial_info: str = Field(..., description="도어락 비밀번호 또는 의료보험 등 비상시 필요한 핵심 정보 요약")

class VipPlanSection(BaseModel):
    title: str = Field(default="Premium Home Caregiver Guide & Plan")
    subtitle: str = Field(default="어르신 전담 간병인을 위한 VIP 돌봄 계획서")
    clinicalPurpose: list[str] = Field(default_factory=list, description="이 리포트가 집중하는 케어 방향성 요약")
    detailedCareRisks: list[CareRiskItem] = Field(default_factory=list, description="설문 데이터 기반 커스텀 리스크 및 예방 수칙 목록")
    behavioralInterventions: list[str] = Field(default_factory=list, description="문제행동 감지 시 환자를 진정시키는 구체적 행동 팁 리스트")
    environmentalSafetyGuides: list[str] = Field(default_factory=list, description="문턱, 계단 등 주거 환경별 낙상 및 안전 사고 방지 수칙 리스트")
    emergencyProtocol: EmergencyProtocolSection = Field(default_factory=EmergencyProtocolSection, description="응급 상황 발생 시 1초 만에 확인하는 초동 매뉴얼")

# OpenAI의 최종 Output이 아래 형태의 JSON만 리턴하도록 강제
class VIPCareScheduleOutput(BaseModel):
    format: str = AI_REPORT_OUTPUT_FORMAT
    weeklySchedule: list[DaySchedule] = Field(..., description="7일간의 요일별 요양 상세 스케줄")
    vipPlan: VipPlanSection = Field(..., description="간병인을 위한 VIP 돌봄 계획서 요약 정보")

    #@field_validator("format")
    #@classmethod
    #def validate_format(cls, value: str) -> str:
    #    if value != AI_REPORT_OUTPUT_FORMAT:
    #        raise ValueError("Unsupported AI report output format.")
    #    return value

    @field_validator("weeklySchedule")
    @classmethod
    def validate_seven_days(cls, value: list[DaySchedule]) -> list[DaySchedule]:
        if len(value) != 7:
            raise ValueError("weeklySchedule 배열에는 7일간의 데이터가 완벽히 채워져 있어야 합니다.")
        return value
    
class AIReportUpdateRequest(BaseModel):
    """관리자가 생성된 AI 초안을 직접 검토하고 UI에서 수정 편집하여 반영할 때 사용하는 요청 검증 스키마"""
    format: str = AI_REPORT_OUTPUT_FORMAT
    weeklySchedule: list[DaySchedule] = Field(..., description="관리자가 수정 완료한 7일간의 요양 스케줄")
    vipPlan: VipPlanSection = Field(..., description="관리자가 수정 완료한 계획서 디테일")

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

class AIRequestAdminRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: UUID
    survey_response_id: UUID
    ai_report_id: UUID
    status: str
    approved_by: UUID | None
    approved_at: datetime | None
    created_at: datetime

class AIApprovalAdminSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    survey_response_id: UUID
    user_id: UUID

    ai_request_id: UUID | None
    request_status: str | None

    patient_id: UUID | None
    patient_name: str | None
    patient_gender: str | None
    patient_birth_date: date | None
    patient_age: int | None

    cognitive_status: str | None = None
    score: int | None = None
    answer_count: int = 0

    generation_status: AIReportGenerationStatus

    review_status: str | None
    latest_revision_id: UUID | None
    has_revision: bool

    created_at: datetime
    updated_at: datetime
    generated_at: datetime | None
    approved_at: datetime | None