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
        # user-facing 결과는 current_user 소유 + APPROVED revision만 조회한다.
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
        # 소유권 실패와 미승인 상태를 모두 None으로 숨겨 endpoint가 404로 응답하게 한다.
        return (
            db.query(ReportRevision)
            .filter(
                ReportRevision.id == result_id,
                ReportRevision.user_id == user_id,
                ReportRevision.review_status == ReportRevisionStatus.APPROVED.value,
            )
            .first()
        )
