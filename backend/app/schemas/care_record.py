from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ScheduleChecklistUpsert(
    BaseModel
):
    assignment_id: UUID
    care_date: date
    report_revision_id: UUID

    item_ids: list[str] = Field(
        default_factory=list,
        max_length=200,
    )

    checked_item_ids: list[
        str
    ] = Field(
        default_factory=list,
        max_length=200,
    )


class CareRecordUpsert(BaseModel):
    assignment_id: UUID
    care_date: date

    work_minutes: int = Field(
        default=0,
        ge=0,
    )
    night_minutes: int = Field(
        default=0,
        ge=0,
    )
    holiday_minutes: int = Field(
        default=0,
        ge=0,
    )

    checklist: dict[str, Any] = Field(
        default_factory=dict
    )
    observation: dict[str, Any] = Field(
        default_factory=dict
    )
    meals: dict[str, Any] = Field(
        default_factory=dict
    )
    bowel_sleep: dict[str, Any] = Field(
        default_factory=dict
    )
    handover: dict[str, Any] = Field(
        default_factory=dict
    )
    risk_level: str = Field(default="NORMAL", pattern="^(NORMAL|HIGH)$")
    risk_category: str | None = Field(
        default=None,
        pattern="^(FALL|MEDICATION|VITAL_CHANGE|BEHAVIOR|OTHER)$",
    )

    @model_validator(mode="after")
    def validate_risk_category(self) -> "CareRecordUpsert":
        if self.risk_level == "HIGH" and self.risk_category is None:
            raise ValueError("risk_category is required when risk_level is HIGH.")
        if self.risk_level == "NORMAL" and self.risk_category is not None:
            raise ValueError("risk_category is only allowed when risk_level is HIGH.")
        return self


class CareRecordRead(BaseModel):
    model_config = ConfigDict(
        from_attributes=True
    )

    id: UUID
    assignment_id: UUID
    patient_id: UUID
    caregiver_id: UUID
    care_date: date

    work_minutes: int
    night_minutes: int
    holiday_minutes: int

    checklist: dict[str, Any]
    schedule_checklist: dict[
        str,
        Any,
    ]
    observation: dict[str, Any]
    meals: dict[str, Any]
    bowel_sleep: dict[str, Any]
    handover: dict[str, Any]
    risk_level: str
    risk_category: str | None

    created_at: datetime
    updated_at: datetime
