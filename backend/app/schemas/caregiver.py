from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


class CaregiverSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    gender: str | None
    birth_date: date | None
    experience_years: int | None
    introduction: str | None
    services: list[Any]
    service_regions: list[Any]
    languages: list[Any]
    certifications: list[Any]
    preferred_work_types: list[Any]
    availability: dict[str, Any]
    base_hourly_rate: Decimal | None
    rating: Decimal | None
    review_count: int
    status: str
    created_at: datetime
    updated_at: datetime


class AdminCaregiverRead(CaregiverSummary):
    user_id: UUID | None
    phone: str | None
    profile: dict[str, Any]


class AdminCaregiverUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    phone: str | None = Field(default=None, max_length=30)
    gender: str | None = Field(default=None, max_length=20)
    birth_date: date | None = None
    experience_years: int | None = Field(default=None, ge=0, le=80)
    introduction: str | None = None
    services: list[Any] | None = None
    service_regions: list[Any] | None = None
    languages: list[Any] | None = None
    certifications: list[Any] | None = None
    preferred_work_types: list[Any] | None = None
    availability: dict[str, Any] | None = None
    base_hourly_rate: Decimal | None = Field(default=None, ge=0)
    status: str | None = Field(default=None, max_length=30)
    profile: dict[str, Any] | None = None


class CaregiverAssignmentCreate(BaseModel):
    patient_id: UUID
    report_revision_id: UUID
    caregiver_id: UUID

    hourly_rate: Decimal | None = Field(
        default=None,
        ge=0,
    )

    start_date: date
    end_date: date

    memo: str | None = None

    @model_validator(mode="after")
    def validate_assignment_period(
        self,
    ) -> "CaregiverAssignmentCreate":
        if self.end_date < self.start_date:
            raise ValueError(
                "Assignment end date cannot be "
                "before start date."
            )

        return self


class CaregiverAssignmentUpdate(BaseModel):
    caregiver_id: UUID | None = None
    hourly_rate: Decimal | None = Field(default=None, ge=0)
    start_date: date | None = None
    end_date: date | None = None
    status: str | None = Field(default=None, max_length=30)
    memo: str | None = None


class CaregiverAssignmentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: UUID
    report_revision_id: UUID | None
    guardian_id: UUID
    caregiver_id: UUID
    patient_name: str | None = None
    patient_gender: str | None = None
    guardian_name: str | None = None
    caregiver_name: str | None = None
    hourly_rate: Decimal | None
    start_date: date
    end_date: date
    status: str
    memo: str | None
    requested_by: UUID | None
    approved_by: UUID | None
    cancelled_by: UUID | None
    caregiver_completion_requested_by: UUID | None
    guardian_completed_by: UUID | None
    requested_at: datetime
    approved_at: datetime | None
    cancelled_at: datetime | None
    caregiver_completion_requested_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime

class CaregiverAssignmentCompleteRequest(
    BaseModel
):
    rating: int = Field(
        ge=1,
        le=5,
    )
    comment: str | None = Field(
        default=None,
        max_length=1000,
    )

class CaregiverSelfRead(CaregiverSummary):
    user_id: UUID | None
    phone: str | None
    profile: dict[str, Any]


class CaregiverSelfUpdate(BaseModel):
    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=50,
    )
    phone: str | None = Field(
        default=None,
        max_length=30,
    )
    gender: str | None = Field(
        default=None,
        max_length=20,
    )
    birth_date: date | None = None
    experience_years: int | None = Field(
        default=None,
        ge=0,
        le=80,
    )
    introduction: str | None = None
    services: list[Any] | None = None
    service_regions: list[Any] | None = None
    languages: list[Any] | None = None
    certifications: list[Any] | None = None
    preferred_work_types: list[Any] | None = None
    availability: dict[str, Any] | None = None
    base_hourly_rate: Decimal | None = Field(
        default=None,
        ge=0,
    )
    profile: dict[str, Any] | None = None


class CaregiverAssignedPatientRead(BaseModel):
    assignment_id: UUID
    assignment_status: str
    assignment_start_date: date
    assignment_end_date: date
    caregiver_completion_requested_at: datetime | None
    hourly_rate: Decimal | None
    assignment_memo: str | None

    patient_id: UUID
    patient_name: str
    birth_date: date | None
    gender: str | None
    relation: str | None
    patient_phone: str | None
    diagnosis: str | None
    cognitive_status: str | None
    mobility_status: str | None
    address: str | None
    patient_memo: str | None
    care_status: str
    profile: dict[str, Any]

    guardian_id: UUID
    guardian_name: str | None
    guardian_phone: str | None
    
class CaregiverAssignmentScheduleRead(BaseModel):
    assignment_id: UUID
    patient_id: UUID
    patient_name: str
    report_revision_id: UUID

    assignment_status: str
    start_date: date
    end_date: date

    result: dict[str, Any]
    approved_at: datetime | None

class CaregiverSurveySummaryItem(
    BaseModel
):
    key: str
    label: str
    value: str


class CaregiverSurveySummarySection(
    BaseModel
):
    title: str
    items: list[
        CaregiverSurveySummaryItem
    ]


class CaregiverPatientSurveySummaryRead(
    BaseModel
):
    patient_id: UUID
    patient_name: str
    survey_response_id: UUID
    submitted_at: datetime | None
    sections: list[
        CaregiverSurveySummarySection
    ]

class CaregiverSurveySummaryItem(
    BaseModel
):
    key: str
    label: str
    value: str


class CaregiverSurveySummarySection(
    BaseModel
):
    title: str
    items: list[
        CaregiverSurveySummaryItem
    ]


class CaregiverPatientSurveySummaryRead(
    BaseModel
):
    patient_id: UUID
    patient_name: str
    survey_response_id: UUID
    submitted_at: datetime | None
    sections: list[
        CaregiverSurveySummarySection
    ]