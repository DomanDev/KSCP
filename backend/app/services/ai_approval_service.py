from datetime import date
from uuid import UUID

from sqlalchemy.orm import Session, joinedload

from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.report_revision import ReportRevision
from app.models.survey import SurveyResponse
from app.schemas.ai_report import AIApprovalAdminSummary


class AIApprovalService:
    @staticmethod
    def list_approval_items(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        generation_status: AIReportGenerationStatus | None = None,
        status: AIRequestStatus | None = None,
        user_id: UUID | None = None,
        survey_response_id: UUID | None = None,
    ) -> list[AIApprovalAdminSummary]:
        """
        관리자 AI 승인 목록을 조회합니다.

        AIReport를 기준으로 환자, AIRequest, 최신 ReportRevision 정보를
        결합하여 관리자 화면에 필요한 요약 데이터를 반환합니다.
        """

        query = db.query(AIReport).options(
            joinedload(AIReport.survey_response).joinedload(
                SurveyResponse.patient
            ),
        )

        # AIRequest와 AIReport는 ai_report_id로 직접 연결합니다.
        # 같은 설문에 여러 요청이 생겨도 정확한 요청을 조회할 수 있습니다.
        if status is not None:
            query = (
                query.join(
                    AIRequest,
                    AIRequest.ai_report_id == AIReport.id,
                )
                .filter(
                    AIRequest.status == status.value,
                )
            )

        if generation_status is not None:
            query = query.filter(
                AIReport.generation_status
                == generation_status.value
            )

        if user_id is not None:
            query = query.filter(
                AIReport.user_id == user_id
            )

        if survey_response_id is not None:
            query = query.filter(
                AIReport.survey_response_id
                == survey_response_id
            )

        reports = (
            query.order_by(
                AIReport.created_at.desc(),
                AIReport.id.desc(),
            )
            .offset(skip)
            .limit(limit)
            .all()
        )

        report_ids = [
            report.id
            for report in reports
        ]

        requests_by_report_id = (
            AIApprovalService._requests_by_report_id(
                db,
                report_ids,
            )
        )

        revisions_by_report_id = (
            AIApprovalService._latest_revisions_by_report_id(
                db,
                report_ids,
            )
        )

        return [
            AIApprovalService._build_summary(
                report=report,
                latest_revision=revisions_by_report_id.get(
                    report.id
                ),
                ai_request=requests_by_report_id.get(
                    report.id
                ),
            )
            for report in reports
        ]

    @staticmethod
    def _requests_by_report_id(
        db: Session,
        report_ids: list[UUID],
    ) -> dict[UUID, AIRequest]:
        """
        AIReport ID를 기준으로 연결된 AIRequest를 조회합니다.

        AIRequest.ai_report_id에는 고유 제약조건이 있으므로
        하나의 보고서에는 하나의 요청만 연결됩니다.
        """

        if not report_ids:
            return {}

        ai_requests = (
            db.query(AIRequest)
            .filter(
                AIRequest.ai_report_id.in_(report_ids)
            )
            .all()
        )

        return {
            ai_request.ai_report_id: ai_request
            for ai_request in ai_requests
        }

    @staticmethod
    def _latest_revisions_by_report_id(
        db: Session,
        report_ids: list[UUID],
    ) -> dict[UUID, ReportRevision]:
        """
        각 AIReport의 가장 최신 ReportRevision을 조회합니다.
        """

        if not report_ids:
            return {}

        revisions = (
            db.query(ReportRevision)
            .filter(
                ReportRevision.ai_report_id.in_(
                    report_ids
                )
            )
            .order_by(
                ReportRevision.ai_report_id.asc(),
                ReportRevision.created_at.desc(),
                ReportRevision.id.desc(),
            )
            .all()
        )

        latest_by_report_id: dict[
            UUID,
            ReportRevision,
        ] = {}

        for revision in revisions:
            latest_by_report_id.setdefault(
                revision.ai_report_id,
                revision,
            )

        return latest_by_report_id

    @staticmethod
    def _build_summary(
        report: AIReport,
        latest_revision: ReportRevision | None,
        ai_request: AIRequest | None,
    ) -> AIApprovalAdminSummary:
        """
        AIReport, AIRequest, ReportRevision 데이터를
        관리자 승인 목록 응답 형식으로 변환합니다.
        """

        survey_response = report.survey_response

        patient = (
            survey_response.patient
            if survey_response is not None
            else None
        )

        return AIApprovalAdminSummary(
            id=report.id,

            ai_request_id=(
                ai_request.id
                if ai_request is not None
                else None
            ),
            request_status=(
                AIRequestStatus(ai_request.status)
                if ai_request is not None
                else None
            ),

            survey_response_id=(
                report.survey_response_id
            ),
            user_id=report.user_id,

            patient_id=(
                patient.id
                if patient is not None
                else None
            ),
            patient_name=(
                patient.name
                if patient is not None
                else None
            ),
            patient_gender=(
                patient.gender
                if patient is not None
                else None
            ),
            patient_birth_date=(
                patient.birth_date
                if patient is not None
                else None
            ),
            patient_age=(
                AIApprovalService._calculate_age(
                    patient.birth_date
                )
                if patient is not None
                else None
            ),

            # 공식 점수 산정 기준이 확정되기 전까지
            # 설문 답변으로 임의 점수를 만들지 않습니다.
            cognitive_status=(
                patient.cognitive_status
                if patient is not None
                else None
            ),
            score=None,
            answer_count=(
                len(survey_response.answers)
                if survey_response is not None
                else 0
            ),

            generation_status=AIReportGenerationStatus(
                report.generation_status
            ),

            review_status=(
                latest_revision.review_status
                if latest_revision is not None
                else None
            ),
            latest_revision_id=(
                latest_revision.id
                if latest_revision is not None
                else None
            ),
            has_revision=(
                latest_revision is not None
            ),

            created_at=report.created_at,
            updated_at=report.updated_at,
            generated_at=report.generated_at,
            approved_at=(
                latest_revision.approved_at
                if latest_revision is not None
                else None
            ),
        )

    @staticmethod
    def _calculate_age(
        birth_date: date | None,
    ) -> int | None:
        """
        생년월일을 기준으로 만 나이를 계산합니다.
        """

        if birth_date is None:
            return None

        today = date.today()

        age = today.year - birth_date.year

        if (
            today.month,
            today.day,
        ) < (
            birth_date.month,
            birth_date.day,
        ):
            age -= 1

        return age