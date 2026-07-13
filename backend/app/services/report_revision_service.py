from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import and_
from sqlalchemy.orm import Session

from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.report_revision import ReportRevision, ReportRevisionStatus

_UNSET = object()

_ALLOWED_UPDATE_TRANSITIONS: dict[str, set[str]] = {
    ReportRevisionStatus.DRAFT.value: {
        ReportRevisionStatus.UNDER_REVIEW.value,
        ReportRevisionStatus.REVISED.value,
        ReportRevisionStatus.REJECTED.value,
    },
    ReportRevisionStatus.UNDER_REVIEW.value: {
        ReportRevisionStatus.REVISED.value,
        ReportRevisionStatus.REJECTED.value,
    },
    ReportRevisionStatus.REVISED.value: {
        ReportRevisionStatus.UNDER_REVIEW.value,
        ReportRevisionStatus.REJECTED.value,
    },
}


class ReportRevisionService:
    FIELD_UNSET = _UNSET

    @staticmethod
    def get_ai_report(db: Session, report_id: UUID) -> AIReport | None:
        return db.query(AIReport).filter(AIReport.id == report_id).first()

    @staticmethod
    def get_revision_by_id(db: Session, revision_id: UUID) -> ReportRevision | None:
        return db.query(ReportRevision).filter(ReportRevision.id == revision_id).first()

    @staticmethod
    def get_approved_revision_for_report(
        db: Session,
        ai_report_id: UUID,
        *,
        exclude_revision_id: UUID | None = None,
    ) -> ReportRevision | None:
        filters = [
            ReportRevision.ai_report_id == ai_report_id,
            ReportRevision.review_status == ReportRevisionStatus.APPROVED.value,
        ]
        if exclude_revision_id is not None:
            filters.append(ReportRevision.id != exclude_revision_id)
        return db.query(ReportRevision).filter(and_(*filters)).first()

    @staticmethod
    def list_revisions_for_report(
        db: Session,
        report_id: UUID,
        *,
        skip: int = 0,
        limit: int = 50,
    ) -> list[ReportRevision]:
        return (
            db.query(ReportRevision)
            .filter(ReportRevision.ai_report_id == report_id)
            .order_by(ReportRevision.created_at.desc(), ReportRevision.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def create_revision_from_report(
        db: Session,
        report_id: UUID,
        *,
        reviewed_by: UUID,
        revised_result: dict[str, Any] | None = None,
        revision_note: str | None = None,
    ) -> ReportRevision:
        report = ReportRevisionService.get_ai_report(db, report_id)
        if report is None:
            raise ValueError("AI report not found.")
        if report.generation_status != AIReportGenerationStatus.GENERATED.value:
            raise ValueError("Only GENERATED AI reports can be revised.")

        # admin revision은 AIReport.original_result를 보존한 채 별도 revised_result로 시작한다.
        revision_content = revised_result if revised_result is not None else report.original_result
        if revision_content is None:
            raise ValueError("Revision content is required.")

        revision = ReportRevision(
            ai_report_id=report.id,
            survey_response_id=report.survey_response_id,
            user_id=report.user_id,
            revised_result=revision_content,
            revision_note=revision_note,
            review_status=ReportRevisionStatus.DRAFT.value,
            reviewed_by=reviewed_by,
            reviewed_at=datetime.now(timezone.utc),
            approved_by=None,
            approved_at=None,
        )
        db.add(revision)
        return revision

    @staticmethod
    def update_revision(
        db: Session,
        revision_id: UUID,
        *,
        reviewed_by: UUID,
        revised_result: dict[str, Any] | object = _UNSET,
        revision_note: str | None | object = _UNSET,
        review_status: ReportRevisionStatus | None = None,
    ) -> ReportRevision:
        revision = ReportRevisionService.get_revision_by_id(db, revision_id)
        if revision is None:
            raise ValueError("Report revision not found.")

        current_status = revision.review_status
        if current_status == ReportRevisionStatus.APPROVED.value:
            raise ValueError("APPROVED report revisions cannot be modified.")
        if current_status == ReportRevisionStatus.REJECTED.value:
            raise ValueError("REJECTED report revisions cannot be modified.")

        if review_status is not None:
            next_status = review_status.value
            if next_status == ReportRevisionStatus.APPROVED.value:
                # 승인 기록과 notification trigger를 한 경로로 묶기 위해 approve endpoint만 허용한다.
                raise ValueError("Approval must use the approval endpoint.")
            if next_status != current_status:
                allowed_next_statuses = _ALLOWED_UPDATE_TRANSITIONS.get(current_status, set())
                if next_status not in allowed_next_statuses:
                    raise ValueError("Invalid report revision status transition.")
                revision.review_status = next_status

        if revised_result is not _UNSET:
            revision.revised_result = revised_result
        if revision_note is not _UNSET:
            revision.revision_note = revision_note

        revision.reviewed_by = reviewed_by
        revision.reviewed_at = datetime.now(timezone.utc)
        return revision

    @staticmethod
    def approve_revision(
        db: Session,
        revision_id: UUID,
        *,
        approved_by: UUID,
    ) -> ReportRevision:
        revision = ReportRevisionService.get_revision_by_id(db, revision_id)
        if revision is None:
            raise ValueError("Report revision not found.")

        if revision.review_status == ReportRevisionStatus.APPROVED.value:
            raise ValueError("APPROVED report revisions cannot be approved again.")

        if revision.review_status == ReportRevisionStatus.REJECTED.value:
            raise ValueError("REJECTED report revisions cannot be approved.")

        # DRAFT / UNDER_REVIEW / REVISED 모두 승인 가능
        if revision.review_status not in {
            ReportRevisionStatus.DRAFT.value,
            ReportRevisionStatus.UNDER_REVIEW.value,
            ReportRevisionStatus.REVISED.value,
        }:
            raise ValueError("Invalid report revision status.")

        if not isinstance(revision.revised_result, dict):
            raise ValueError("revised_result must be a JSON object before approval.")

        approved_revision = ReportRevisionService.get_approved_revision_for_report(
            db,
            revision.ai_report_id,
            exclude_revision_id=revision.id,
        )

        if approved_revision is not None:
            raise ValueError(
                "An APPROVED revision already exists for this AI report."
            )

        now = datetime.now(timezone.utc)
        revision.review_status = ReportRevisionStatus.APPROVED.value
        revision.approved_by = approved_by
        revision.approved_at = now
        revision.reviewed_by = approved_by
        revision.reviewed_at = now
        return revision
