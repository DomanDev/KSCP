from datetime import date, datetime, time
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)

VALID_WORK_DAYS = {
    "MON",
    "TUE",
    "WED",
    "THU",
    "FRI",
    "SAT",
    "SUN",
}


def normalize_work_days(
    values: list[str] | None,
) -> list[str]:
    if not values:
        return []

    normalized_values: list[str] = []

    for value in values:
        normalized_value = value.strip().upper()

        if not normalized_value:
            continue

        if normalized_value not in VALID_WORK_DAYS:
            raise ValueError(
                "work_days must contain only "
                "MON, TUE, WED, THU, FRI, "
                "SAT, or SUN."
            )

        if normalized_value not in normalized_values:
            normalized_values.append(normalized_value)

    return normalized_values


def calculate_minutes_between(
    start_time: time,
    end_time: time,
) -> int:
    start_minutes = start_time.hour * 60 + start_time.minute
    end_minutes = end_time.hour * 60 + end_time.minute

    return end_minutes - start_minutes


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
    work_days: list[str] = Field(
        default_factory=list,
        max_length=7,
    )
    daily_start_time: time | None = None
    daily_end_time: time | None = None
    daily_work_minutes: int = Field(
        default=0,
        ge=0,
        le=1440,
    )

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

        self.work_days = normalize_work_days(
            self.work_days
        )

        has_start_time = self.daily_start_time is not None
        has_end_time = self.daily_end_time is not None

        if has_start_time != has_end_time:
            raise ValueError(
                "daily_start_time and daily_end_time "
                "must be provided together."
            )

        if self.daily_start_time and self.daily_end_time:
            calculated_minutes = calculate_minutes_between(
                self.daily_start_time,
                self.daily_end_time,
            )

            if calculated_minutes <= 0:
                raise ValueError(
                    "daily_end_time must be after "
                    "daily_start_time."
                )

            if self.daily_work_minutes == 0:
                self.daily_work_minutes = calculated_minutes

        return self


class CaregiverAssignmentUpdate(BaseModel):
    caregiver_id: UUID | None = None
    hourly_rate: Decimal | None = Field(default=None, ge=0)
    start_date: date | None = None
    end_date: date | None = None
    work_days: list[str] | None = Field(
        default=None,
        max_length=7,
    )
    daily_start_time: time | None = None
    daily_end_time: time | None = None
    daily_work_minutes: int | None = Field(
        default=None,
        ge=0,
        le=1440,
    )
    status: str | None = Field(default=None, max_length=30)
    memo: str | None = None

    @model_validator(mode="after")
    def validate_work_schedule(
        self,
    ) -> "CaregiverAssignmentUpdate":
        if self.work_days is not None:
            self.work_days = normalize_work_days(
                self.work_days
            )

        if self.daily_start_time and self.daily_end_time:
            calculated_minutes = calculate_minutes_between(
                self.daily_start_time,
                self.daily_end_time,
            )

            if calculated_minutes <= 0:
                raise ValueError(
                    "daily_end_time must be after "
                    "daily_start_time."
                )

            if self.daily_work_minutes == 0:
                self.daily_work_minutes = calculated_minutes

        return self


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
    work_days: list[str] = Field(default_factory=list)
    daily_start_time: time | None = None
    daily_end_time: time | None = None
    daily_work_minutes: int = 0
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
    assignment_work_days: list[str] = Field(default_factory=list)
    assignment_daily_start_time: time | None = None
    assignment_daily_end_time: time | None = None
    assignment_daily_work_minutes: int = 0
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
    work_days: list[str] = Field(default_factory=list)
    daily_start_time: time | None = None
    daily_end_time: time | None = None
    daily_work_minutes: int = 0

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
