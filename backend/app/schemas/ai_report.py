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
    summary: str = Field(..., min_length=1, max_length=2000)
    risk_level: AIReportRiskLevel
    care_needs: dict[str, Any] = Field(default_factory=dict)
    recommendations: list[str] = Field(default_factory=list, max_length=20)
    next_steps: list[str] = Field(default_factory=list, max_length=20)
    disclaimer: str = Field(..., min_length=1, max_length=1000)

    @field_validator("format")
    @classmethod
    def validate_format(cls, value: str) -> str:
        if value != AI_REPORT_OUTPUT_FORMAT:
            raise ValueError("Unsupported AI report output format.")
        return value

    @field_validator("recommendations", "next_steps")
    @classmethod
    def validate_string_list(cls, value: list[str]) -> list[str]:
        for item in value:
            if not item.strip():
                raise ValueError("List items must not be empty.")
            if len(item) > 1000:
                raise ValueError("List items are too long.")
        return value

    @field_validator("disclaimer")
    @classmethod
    def validate_disclaimer(cls, value: str) -> str:
        lowered = value.lower()
        if "ai" not in lowered or "admin" not in lowered or "review" not in lowered:
            raise ValueError("Disclaimer must state that AI output requires admin review.")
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
