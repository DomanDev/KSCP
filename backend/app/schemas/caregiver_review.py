from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
)


class CaregiverReviewRead(
    BaseModel
):
    model_config = ConfigDict(
        from_attributes=True
    )

    id: UUID
    rating: int
    comment: str | None
    created_at: datetime


class CaregiverReviewRatingCount(
    BaseModel
):
    rating: int = Field(
        ge=1,
        le=5,
    )
    count: int = Field(
        ge=0
    )


class CaregiverReviewListRead(
    BaseModel
):
    average_rating: Decimal | None
    review_count: int

    rating_counts: list[
        CaregiverReviewRatingCount
    ]

    reviews: list[
        CaregiverReviewRead
    ]