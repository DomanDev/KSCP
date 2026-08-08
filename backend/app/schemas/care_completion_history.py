from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel

from app.schemas.care_record import (
    CareRecordRead,
)


class CompletedCareReviewRead(
    BaseModel
):
    rating: int
    comment: str | None
    created_at: datetime


class CompletedCareHistoryRead(
    BaseModel
):
    assignment_id: UUID
    patient_id: UUID
    caregiver_id: UUID

    patient_name: str
    caregiver_name: str

    start_date: date
    end_date: date
    hourly_rate: Decimal | None
    assignment_memo: str | None

    completed_at: datetime | None

    review: (
        CompletedCareReviewRead
        | None
    )

    care_records: list[
        CareRecordRead
    ]