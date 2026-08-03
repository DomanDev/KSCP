from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PatientCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    birth_date: date | None = None
    gender: str | None = Field(default=None, max_length=20)
    relation: str | None = Field(default=None, max_length=50)
    phone: str | None = Field(default=None, max_length=30)
    diagnosis: str | None = Field(default=None, max_length=255)
    cognitive_status: str | None = Field(default=None, max_length=50)
    mobility_status: str | None = Field(default=None, max_length=50)
    address: str | None = Field(default=None, max_length=255)
    memo: str | None = None
    profile: dict[str, Any] = Field(default_factory=dict)

class PatientUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    birth_date: date | None = None
    gender: str | None = Field(default=None, max_length=20)
    relation: str | None = Field(default=None, max_length=50)
    phone: str | None = Field(default=None, max_length=30)
    diagnosis: str | None = Field(default=None, max_length=255)
    cognitive_status: str | None = Field(default=None, max_length=50)
    mobility_status: str | None = Field(default=None, max_length=50)
    address: str | None = Field(default=None, max_length=255)
    memo: str | None = None
    profile: dict[str, Any] | None = None
    
class PatientRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    guardian_id: UUID
    name: str
    birth_date: date | None
    gender: str | None
    relation: str | None
    phone: str | None
    diagnosis: str | None
    cognitive_status: str | None
    mobility_status: str | None
    address: str | None
    memo: str | None
    care_status: str
    profile: dict[str, Any]
    created_at: datetime
    updated_at: datetime


class AdminPatientSummary(BaseModel):
    id: UUID
    guardian_id: UUID
    guardian_name: str | None
    guardian_phone: str | None
    name: str
    birth_date: date | None
    age: int | None
    gender: str | None
    cognitive_status: str | None
    mobility_status: str | None
    care_status: str
    assignment_count: int
    care_record_count: int
    schedule_count: int
    created_at: datetime
    updated_at: datetime


class AdminPatientAssignmentSummary(BaseModel):
    id: UUID
    caregiver_id: UUID
    caregiver_name: str
    status: str
    start_date: date
    end_date: date


class AdminPatientWorkflowSummary(BaseModel):
    survey_response_id: UUID | None = None
    survey_response_status: str | None = None
    survey_submitted_at: datetime | None = None
    ai_request_id: UUID | None = None
    ai_request_status: str | None = None
    ai_report_id: UUID | None = None
    ai_generation_status: str | None = None
    report_revision_id: UUID | None = None
    review_status: str | None = None


class AdminPatientDetail(AdminPatientSummary):
    relation: str | None
    phone: str | None
    diagnosis: str | None
    address: str | None
    memo: str | None
    assignments: list[AdminPatientAssignmentSummary]
    workflow: AdminPatientWorkflowSummary
