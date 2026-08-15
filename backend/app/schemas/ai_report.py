from datetime import date, datetime
from enum import Enum
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.ai_report import AIReportGenerationStatus
from app.models.ai_request import AIRequestStatus

AI_REPORT_OUTPUT_FORMAT = "structured_care_report_v1"


class AIReportRiskLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    UNKNOWN = "unknown"

# 타임라인 스키마 정의 (필요시 수정)
class TaskItem(BaseModel):
    time: str = Field(..., description="시간대 (반드시 아침 기상부터 밤 취침까지 00:00 단위 시간순 오름차순으로 공백 없이 촘촘하게 작성)")
    category: str = Field(..., description="카테고리 (필수 포함: 식사·영양, 복약·투약, 위생·청결, 신체재활·운동, 정서·인지, 안전·환경 중 선택)")
    title: str = Field(..., description="일정 제목 (예: [복약] 아침 식후 약 복용, [재활] 상하지 관절 스트레칭, [정서] 선호 음악 감상)")
    detail: str = Field(..., description="간병인이 현장에서 바로 수행할 수 있는 구체적이고 실천적인 비의료적 행동 지침")
    reason: str = Field(..., description="해당 루틴의 목적 및 현장 꿀팁 (예: 복약 누락 방지, 관절 구축 예방, 정서적 안정 도모)")
    priority: str = Field(..., description="중요도 (식사 및 복약은 반드시 '필수', 그 외 재활이나 정서 활동은 상황에 맞게 '필수', '권장', '선택' 중 하나)")

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, value: str) -> str:
        if value not in ["필수", "권장", "선택"]:
            raise ValueError("priority 값은 '필수', '권장', '선택' 중 하나여야 합니다.")
        return value

class DaySchedule(BaseModel):
    day: str = Field(..., description="요일 (월요일부터 일요일까지 7일 모두 누락 없이 작성)")
    tasks: list[TaskItem] = Field(default_factory=list, description="환자의 필수 의식주 및 복약 루틴을 기본으로 깔고, 건강·재활 운동이나 정서·인지 프로그램이 조화롭게 포함된 아침부터 밤까지의 촘촘한 타스크 배열")


# ── 요일별 스케줄을 "배열"이 아닌 "7개의 필수 필드를 가진 객체"로 정의 ──
# 이유: OpenAI structured output은 list의 길이(개수)는 강제할 수 없지만,
# object의 필드는 전부 required로 강제되므로, 요일 누락 자체를 원천 차단할 수 있음.
class WeeklySchedule(BaseModel):
    monday: DaySchedule = Field(..., description="월요일 스케줄 (day 필드값은 '월요일'로 작성)")
    tuesday: DaySchedule = Field(..., description="화요일 스케줄 (day 필드값은 '화요일'로 작성)")
    wednesday: DaySchedule = Field(..., description="수요일 스케줄 (day 필드값은 '수요일'로 작성)")
    thursday: DaySchedule = Field(..., description="목요일 스케줄 (day 필드값은 '목요일'로 작성)")
    friday: DaySchedule = Field(..., description="금요일 스케줄 (day 필드값은 '금요일'로 작성)")
    saturday: DaySchedule = Field(..., description="토요일 스케줄 (day 필드값은 '토요일'로 작성)")
    sunday: DaySchedule = Field(..., description="일요일 스케줄 (day 필드값은 '일요일'로 작성)")

    def as_list(self) -> list[DaySchedule]:
        """기존 코드(DB 저장, 프론트 응답 등)와의 호환을 위해 배열 형태로 변환"""
        return [
            self.monday,
            self.tuesday,
            self.wednesday,
            self.thursday,
            self.friday,
            self.saturday,
            self.sunday,
        ]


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
class AIReportOutput(BaseModel):
    format: str = AI_REPORT_OUTPUT_FORMAT
    weeklySchedule: WeeklySchedule = Field(..., description="7일간(월~일)의 요일별 요양 상세 스케줄. 7일 전부 빠짐없이 작성 필수")
    vipPlan: VipPlanSection = Field(..., description="간병인을 위한 VIP 돌봄 계획서 요약 정보")

    @field_validator("format", mode="before")
    @classmethod
    def validate_format(cls, value: Any) -> str:
        # LLM이 클래스 이름('AIReportOutput')이나 임의의 문자열을 넣었을 때 자동 보정
        if not value or value == "AIReportOutput" or value != AI_REPORT_OUTPUT_FORMAT:
            return AI_REPORT_OUTPUT_FORMAT
        return value

    # 참고: weeklySchedule이 WeeklySchedule(객체)로 바뀌면서
    # 7일 누락 여부는 pydantic이 required 필드 검증으로 자동 처리하므로
    # 기존의 validate_seven_days(길이 체크) 검증은 더 이상 필요하지 않아 제거함.


class AIReportUpdateRequest(BaseModel):
    """관리자가 생성된 AI 초안을 직접 검토하고 UI에서 수정 편집하여 반영할 때 사용하는 요청 검증 스키마"""
    # 주의: 이 스키마는 OpenAI에 보내는 게 아니라 관리자 UI에서 넘어오는 값을 검증하는 용도이므로,
    # 프론트가 배열 형태로 보내는 기존 방식을 그대로 유지함 (WeeklySchedule 객체로 바꾸지 않음).
    format: str = AI_REPORT_OUTPUT_FORMAT
    weeklySchedule: list[DaySchedule] = Field(..., description="관리자가 수정 완료한 7일간의 요양 스케줄")
    vipPlan: VipPlanSection = Field(..., description="관리자가 수정 완료한 계획서 디테일")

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
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    ai_request_id: UUID | None
    request_status: AIRequestStatus | None
    schedule_type_ids: list[str] = Field(default_factory=list)

    survey_response_id: UUID
    user_id: UUID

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
