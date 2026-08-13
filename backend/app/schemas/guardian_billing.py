from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class GuardianBillingCostPreviewRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    assignment_id: UUID
    patient_id: UUID
    caregiver_id: UUID

    patient_name: str
    caregiver_name: str

    hourly_rate: Decimal | None
    start_date: date
    end_date: date
    status: str
    memo: str | None

    care_record_count: int
    recorded_minutes: int | None
    night_minutes: int = 0
    holiday_minutes: int = 0
    needs_manual_hours: bool

    created_at: datetime
    updated_at: datetime
