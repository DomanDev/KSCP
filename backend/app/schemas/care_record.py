from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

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


class CareRecordRead(BaseModel):
    model_config = ConfigDict(
        from_attributes=True
    )

    id: UUID
    assignment_id: UUID
    patient_id: UUID
    caregiver_id: UUID
    care_date: date

    checklist: dict[str, Any]
    schedule_checklist: dict[
        str,
        Any,
    ]
    observation: dict[str, Any]
    meals: dict[str, Any]
    bowel_sleep: dict[str, Any]
    handover: dict[str, Any]

    created_at: datetime
    updated_at: datetime