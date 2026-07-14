from datetime import date, datetime, timezone
from uuid import UUID

from sqlalchemy.orm import Session, joinedload

from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.report_revision import ReportRevision
from app.models.survey import SurveyResponse
from app.schemas.ai_report import AIApprovalAdminSummary
from app.models.ai_request import AIRequest, AIRequestStatus


class AIApprovalService:
    @staticmethod
    def list_approval_items(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        generation_status: AIReportGenerationStatus | None = None,
        status: AIRequestStatus | None = None,  # endpoints 넘어오는 status 파라미터 추가
        user_id: UUID | None = None,
        survey_response_id: UUID | None = None,
    ) -> list[AIApprovalAdminSummary]:
        query = db.query(AIReport).options(
            joinedload(AIReport.survey_response).joinedload(SurveyResponse.patient),
        )

        # status 조건이 들어왔을 경우: ai_requests 테이블과 조인하여 필터링
        if status is not None:
            query = query.join(
                AIRequest,
                AIRequest.ai_report_id == AIReport.id,
            ).filter(
                AIRequest.status == status.value,
            )

        if generation_status is not None:
            query = query.filter(AIReport.generation_status == generation_status.value)
        if user_id is not None:
            query = query.filter(AIReport.user_id == user_id)
        if survey_response_id is not None:
            query = query.filter(AIReport.survey_response_id == survey_response_id)

        reports = (
            query.order_by(AIReport.created_at.desc(), AIReport.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

        revisions_by_report_id = AIApprovalService._latest_revisions_by_report_id(
            db,
            [report.id for report in reports],
        )
        report_ids = [report.id for report in reports]

        revisions_by_report_id = (
            AIApprovalService._latest_revisions_by_report_id(
                db,
                report_ids,
            )
        )

        requests_by_report_id = (
            AIApprovalService._requests_by_report_id(
                db,
                report_ids,
            )
        )

        return [
            AIApprovalService._build_summary(
                report,
                revisions_by_report_id.get(report.id),
                requests_by_report_id.get(report.id),
            )
            for report in reports
        ]

    @staticmethod
    def _latest_revisions_by_report_id(
        db: Session,
        report_ids: list[UUID],
    ) -> dict[UUID, ReportRevision]:
        if not report_ids:
            return {}

        revisions = (
            db.query(ReportRevision)
            .filter(ReportRevision.ai_report_id.in_(report_ids))
            .order_by(
                ReportRevision.ai_report_id.asc(),
                ReportRevision.created_at.desc(),
                ReportRevision.id.desc(),
            )
            .all()
        )
        latest_by_report_id: dict[UUID, ReportRevision] = {}
        for revision in revisions:
            latest_by_report_id.setdefault(revision.ai_report_id, revision)
        return latest_by_report_id
    
    @staticmethod
    def _requests_by_report_id(
        db: Session,
        report_ids: list[UUID],
    ) -> dict[UUID, AIRequest]:
        if not report_ids:
            return {}

        requests = (
            db.query(AIRequest)
            .filter(AIRequest.ai_report_id.in_(report_ids))
            .all()
        )

        return {
            ai_request.ai_report_id: ai_request
            for ai_request in requests
        }
    
    @staticmethod
    def _build_summary(
        report: AIReport,
        latest_revision: ReportRevision | None,
        ai_request: AIRequest | None,
    ) -> AIApprovalAdminSummary:
        survey_response = report.survey_response
        patient = survey_response.patient if survey_response is not None else None

        return AIApprovalAdminSummary(
            id=report.id,
            survey_response_id=report.survey_response_id,
            user_id=report.user_id,
            ai_request_id=(
                ai_request.id
                if ai_request is not None
                else None
            ),
            request_status=(
                ai_request.status
                if ai_request is not None
                else None
            ),
            patient_id=patient.id if patient is not None else None,
            patient_name=patient.name if patient is not None else None,
            patient_gender=patient.gender if patient is not None else None,
            patient_birth_date=patient.birth_date if patient is not None else None,
            patient_age=AIApprovalService._calculate_age(patient.birth_date)
            if patient is not None
            else None,
            # score/cognitive_status는 공식 산정 기준이 정해질 때까지 임의 추출하지 않는다.
            # Patient 등록/수정에서 정규화된 상태값만 사용하고 설문 답변은 파싱하지 않습니다.
            cognitive_status=patient.cognitive_status if patient is not None else None,
            score=None,
            answer_count=len(survey_response.answers) if survey_response is not None else 0,
            generation_status=AIReportGenerationStatus(report.generation_status),
            review_status=latest_revision.review_status if latest_revision is not None else None,
            latest_revision_id=latest_revision.id if latest_revision is not None else None,
            has_revision=latest_revision is not None,
            created_at=report.created_at,
            updated_at=report.updated_at,
            generated_at=report.generated_at,
            approved_at=latest_revision.approved_at if latest_revision is not None else None,
            
        )

    @staticmethod
    def _calculate_age(birth_date: date | None) -> int | None:
        if birth_date is None:
            return None

        today = date.today()
        age = today.year - birth_date.year
        if (today.month, today.day) < (birth_date.month, birth_date.day):
            age -= 1
        return age
    
    @staticmethod
    def get_request_by_report_id(
        db: Session,
        ai_report_id: UUID,
        *,
        for_update: bool = False,
    ) -> AIRequest | None:
        query = db.query(AIRequest).filter(
            AIRequest.ai_report_id == ai_report_id
        )

        if for_update:
            query = query.with_for_update()

        return query.one_or_none()

    @staticmethod
    def approve_request(
        db: Session,
        ai_report_id: UUID,
        *,
        approved_by: UUID,
    ) -> AIRequest:
        ai_request = AIApprovalService.get_request_by_report_id(
            db,
            ai_report_id,
            for_update=True,
        )

        if ai_request is None:
            raise ValueError("AI request not found.")

        if ai_request.status != AIRequestStatus.REQUESTED.value:
            raise ValueError(
                "Only REQUESTED AI requests can be approved."
            )

        report = (
            db.query(AIReport)
            .filter(AIReport.id == ai_report_id)
            .with_for_update()
            .one_or_none()
        )

        if report is None:
            raise ValueError("AI report not found.")

        if (
            report.generation_status
            != AIReportGenerationStatus.PENDING.value
        ):
            raise ValueError(
                "Only PENDING AI reports can be approved."
            )

        now = datetime.now(timezone.utc)

        ai_request.status = AIRequestStatus.APPROVED.value
        ai_request.approved_by = approved_by
        ai_request.approved_at = now

        return ai_request