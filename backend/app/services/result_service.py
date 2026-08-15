from __future__ import annotations

from uuid import UUID

from sqlalchemy.orm import Session, joinedload

from app.models.report_revision import (
    ReportRevision,
    ReportRevisionStatus,
)
from app.models.survey import SurveyResponse


class ResultService:
    @staticmethod
    def list_approved_results_for_user(
        db: Session,
        user_id: UUID,
    ) -> list[ReportRevision]:
        """
        로그인한 보호자에게 속한 최종 승인 결과를 조회합니다.

        결과를 환자별로 구분할 수 있도록
        SurveyResponse와 Patient를 함께 로딩하고,
        선택된 스케줄 유형(schedule_type_ids)을 표시하기 위해
        AIRequest도 함께 로딩합니다.
        """

        return (
            db.query(ReportRevision)
            .options(
                joinedload(
                    ReportRevision.survey_response
                ).joinedload(
                    SurveyResponse.patient
                ),
                joinedload(ReportRevision.ai_request),
            )
            .filter(
                ReportRevision.user_id == user_id,
                ReportRevision.review_status
                == ReportRevisionStatus.APPROVED.value,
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
        """
        보호자 본인의 최종 승인 결과 하나를 조회합니다.

        미승인 결과와 다른 보호자의 결과는 반환하지 않습니다.
        """

        return (
            db.query(ReportRevision)
            .options(
                joinedload(
                    ReportRevision.survey_response
                ).joinedload(
                    SurveyResponse.patient
                ),
                joinedload(ReportRevision.ai_request),
            )
            .filter(
                ReportRevision.id == result_id,
                ReportRevision.user_id == user_id,
                ReportRevision.review_status
                == ReportRevisionStatus.APPROVED.value,
            )
            .first()
        )