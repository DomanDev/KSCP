from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class CaregiverMatchRequestCreate(BaseModel):
    patient_id: UUID
    caregiver_id: UUID
    request_message: str | None = Field(
        default=None,
        max_length=1000,
    )


class CaregiverMatchRequestRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: UUID
    guardian_id: UUID
    caregiver_id: UUID
    status: str
    request_message: str | None
    response_message: str | None
    responded_at: datetime | None
    created_at: datetime
    updated_at: datetime