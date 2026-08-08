from uuid import UUID

from sqlalchemy.orm import Session

from app.models.care_record import (
    CareRecord,
)
from app.models.caregiver import (
    Caregiver,
)
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.caregiver_review import (
    CaregiverReview,
)
from app.models.patient import Patient
from app.schemas.care_completion_history import (
    CompletedCareHistoryRead,
    CompletedCareReviewRead,
)


class CareCompletionHistoryService:
    @staticmethod
    def _build_history(
        db: Session,
        *,
        assignment:
            CaregiverAssignment,
    ) -> CompletedCareHistoryRead:
        patient = db.get(
            Patient,
            assignment.patient_id,
        )

        caregiver = db.get(
            Caregiver,
            assignment.caregiver_id,
        )

        if patient is None:
            raise ValueError(
                "Patient not found."
            )

        if caregiver is None:
            raise ValueError(
                "Caregiver not found."
            )

        review = (
            db.query(
                CaregiverReview
            )
            .filter(
                CaregiverReview
                .assignment_id
                == assignment.id
            )
            .first()
        )

        care_records = (
            db.query(
                CareRecord
            )
            .filter(
                CareRecord.assignment_id
                == assignment.id
            )
            .order_by(
                CareRecord
                .care_date.asc(),
                CareRecord
                .created_at.asc(),
            )
            .all()
        )

        return CompletedCareHistoryRead(
            assignment_id=assignment.id,
            patient_id=assignment.patient_id,
            caregiver_id=(
                assignment.caregiver_id
            ),
            patient_name=patient.name,
            caregiver_name=(
                caregiver.name
            ),
            start_date=(
                assignment.start_date
            ),
            end_date=(
                assignment.end_date
            ),
            hourly_rate=(
                assignment.hourly_rate
            ),
            assignment_memo=(
                assignment.memo
            ),
            completed_at=(
                assignment.completed_at
            ),
            review=(
                CompletedCareReviewRead(
                    rating=review.rating,
                    comment=review.comment,
                    created_at=(
                        review.created_at
                    ),
                )
                if review
                else None
            ),
            care_records=[
                record
                for record
                in care_records
            ],
        )

    @staticmethod
    def get_for_caregiver(
        db: Session,
        *,
        assignment_id: UUID,
        caregiver_id: UUID,
    ) -> CompletedCareHistoryRead | None:
        assignment = (
            db.query(
                CaregiverAssignment
            )
            .filter(
                CaregiverAssignment.id
                == assignment_id,
                CaregiverAssignment
                .caregiver_id
                == caregiver_id,
                CaregiverAssignment.status
                == (
                    CaregiverAssignmentStatus
                    .COMPLETED.value
                ),
            )
            .first()
        )

        if assignment is None:
            return None

        return (
            CareCompletionHistoryService
            ._build_history(
                db,
                assignment=assignment,
            )
        )

    @staticmethod
    def get_for_guardian(
        db: Session,
        *,
        assignment_id: UUID,
        guardian_id: UUID,
    ) -> CompletedCareHistoryRead | None:
        assignment = (
            db.query(
                CaregiverAssignment
            )
            .filter(
                CaregiverAssignment.id
                == assignment_id,
                CaregiverAssignment
                .guardian_id
                == guardian_id,
                CaregiverAssignment.status
                == (
                    CaregiverAssignmentStatus
                    .COMPLETED.value
                ),
            )
            .first()
        )

        if assignment is None:
            return None

        return (
            CareCompletionHistoryService
            ._build_history(
                db,
                assignment=assignment,
            )
        )

    @staticmethod
    def get_for_admin(
        db: Session,
        *,
        assignment_id: UUID,
    ) -> CompletedCareHistoryRead | None:
        assignment = (
            db.query(
                CaregiverAssignment
            )
            .filter(
                CaregiverAssignment.id
                == assignment_id,
                CaregiverAssignment.status
                == (
                    CaregiverAssignmentStatus
                    .COMPLETED.value
                ),
            )
            .first()
        )

        if assignment is None:
            return None

        return (
            CareCompletionHistoryService
            ._build_history(
                db,
                assignment=assignment,
            )
        )
    