from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session

from app.models.report_revision import ReportRevision, ReportRevisionStatus


class ResultService:
    @staticmethod
    def list_approved_results_for_user(
        db: Session,
        user_id: UUID,
    ) -> list[ReportRevision]:
        return (
            db.query(ReportRevision)
            .filter(
                ReportRevision.user_id == user_id,
                ReportRevision.review_status == ReportRevisionStatus.APPROVED.value,
            )
            .order_by(
                ReportRevision.approved_at.desc(),
                ReportRevision.created_at.desc(),
                ReportRevision.id.desc(),
            )
            .all()
        )

    @staticmethod
    def get_approved_result_for_user(
        db: Session,
        user_id: UUID,
        result_id: UUID,
    ) -> ReportRevision | None:
        return (
            db.query(ReportRevision)
            .filter(
                ReportRevision.id == result_id,
                ReportRevision.user_id == user_id,
                ReportRevision.review_status == ReportRevisionStatus.APPROVED.value,
            )
            .first()
        )
