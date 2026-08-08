from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.caregiver_review import (
    CaregiverReview,
)
from app.schemas.caregiver_review import (
    CaregiverReviewListRead,
    CaregiverReviewRatingCount,
    CaregiverReviewRead,
)


class CaregiverReviewService:
    @staticmethod
    def list_caregiver_reviews(
        db: Session,
        *,
        caregiver_id: UUID,
        skip: int = 0,
        limit: int = 50,
    ) -> CaregiverReviewListRead:
        (
            average_rating,
            review_count,
        ) = (
            db.query(
                func.avg(
                    CaregiverReview.rating
                ),
                func.count(
                    CaregiverReview.id
                ),
            )
            .filter(
                CaregiverReview.caregiver_id
                == caregiver_id
            )
            .one()
        )

        distribution_rows = (
            db.query(
                CaregiverReview.rating,
                func.count(
                    CaregiverReview.id
                ),
            )
            .filter(
                CaregiverReview.caregiver_id
                == caregiver_id
            )
            .group_by(
                CaregiverReview.rating
            )
            .all()
        )

        counts_by_rating = {
            int(rating): int(count)
            for rating, count
            in distribution_rows
        }

        reviews = (
            db.query(
                CaregiverReview
            )
            .filter(
                CaregiverReview.caregiver_id
                == caregiver_id
            )
            .order_by(
                CaregiverReview
                .created_at.desc(),
                CaregiverReview.id.desc(),
            )
            .offset(skip)
            .limit(limit)
            .all()
        )

        return (
            CaregiverReviewListRead(
                average_rating=(
                    average_rating
                ),
                review_count=int(
                    review_count or 0
                ),
                rating_counts=[
                    CaregiverReviewRatingCount(
                        rating=rating,
                        count=(
                            counts_by_rating.get(
                                rating,
                                0,
                            )
                        ),
                    )
                    for rating
                    in range(
                        5,
                        0,
                        -1,
                    )
                ],
                reviews=[
                    CaregiverReviewRead
                    .model_validate(
                        review
                    )
                    for review
                    in reviews
                ],
            )
        )