from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.survey import Survey, SurveyResponse
from app.services.ai_provider import AIProvider
from app.services.prompt_builder import SanitizedSurveyInputBuilder


class AIReportService:
    PROVIDER_TIMEOUT_SECONDS = settings.AI_PROVIDER_TIMEOUT_SECONDS
    AUTOMATIC_RETRIES_ENABLED = False
    DEFAULT_PROVIDER = settings.AI_PROVIDER
    DEFAULT_MODEL_NAME = settings.AI_MODEL_NAME
    DEFAULT_PROMPT_VERSION = settings.AI_PROMPT_VERSION
    DUPLICATE_BLOCKING_STATUSES = {
        AIReportGenerationStatus.PENDING.value,
        AIReportGenerationStatus.GENERATING.value,
    }

    @staticmethod
    def get_survey_response(db: Session, survey_response_id: UUID) -> SurveyResponse | None:
        # [변경점 1] 동적 마스킹을 위해 survey_response를 가져올 때 patient 관계도 미리 로드(joinedload)합니다.
        return (
            db.query(SurveyResponse)
            .options(
                joinedload(SurveyResponse.survey).joinedload(Survey.questions),
                joinedload(SurveyResponse.patient),
            )
            .filter(SurveyResponse.id == survey_response_id)
            .first()
        )

    @staticmethod
    def get_duplicate_blocking_report(
        db: Session,
        survey_response_id: UUID,
    ) -> AIReport | None:
        return (
            db.query(AIReport)
            .filter(
                AIReport.survey_response_id == survey_response_id,
                AIReport.generation_status.in_(AIReportService.DUPLICATE_BLOCKING_STATUSES),
            )
            .order_by(AIReport.created_at.desc())
            .first()
        )

    @staticmethod
    def list_reports(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        generation_status: AIReportGenerationStatus | None = None,
        user_id: UUID | None = None,
        survey_response_id: UUID | None = None,
    ) -> list[AIReport]:
        query = db.query(AIReport)

        if generation_status is not None:
            query = query.filter(AIReport.generation_status == generation_status.value)
        if user_id is not None:
            query = query.filter(AIReport.user_id == user_id)
        if survey_response_id is not None:
            query = query.filter(AIReport.survey_response_id == survey_response_id)

        return (
            query.order_by(AIReport.created_at.desc(), AIReport.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def get_report_by_id(db: Session, report_id: UUID) -> AIReport | None:
        return db.query(AIReport).filter(AIReport.id == report_id).first()

    @staticmethod
    def generate_report_with_provider(
        db: Session,
        report_id: UUID,
        provider: AIProvider,
    ) -> AIReport:
        report = AIReportService.get_report_by_id(db, report_id)
        if report is None:
            raise ValueError("AI report not found.")

        AIReportService._require_status(
            report,
            expected=AIReportGenerationStatus.PENDING,
            action="generate report",
        )

        report.provider = provider.provider_name
        report.model_name = provider.model_name
        AIReportService.mark_generating(report)
        db.flush()

        try:
            provider_response = provider.generate_report(report.prompt_input_summary or {})
            result = provider_response.result_dict()
            token_usage = provider_response.token_usage_dict()
        except Exception as exc:
            # 원본 에러 메시지를 터미널에 강제로 출력해서 확인합니다.
            print(f"=== [AI GENERATION ERROR DETAILS] ===: {repr(exc)}")
            
            AIReportService.store_failed_result(report, str(exc))
            return report

        AIReportService.store_generated_result(
            report,
            result,
            token_usage=token_usage,
        )
        return report

    @staticmethod
    def create_pending_report_from_response(
        db: Session,
        survey_response_id: UUID,
        *,
        schedule_type_ids: list[str] | None = None, # 인자 추가
        provider: str = DEFAULT_PROVIDER,
        model_name: str | None = DEFAULT_MODEL_NAME,
        prompt_version: str = DEFAULT_PROMPT_VERSION,
        prompt_builder: type[SanitizedSurveyInputBuilder] = SanitizedSurveyInputBuilder,
    ) -> AIReport:
        survey_response = AIReportService.get_survey_response(db, survey_response_id)
        if survey_response is None:
            raise ValueError("Survey response not found.")

        # [변경점 2] 매핑된 patient 객체가 존재하면 객체의 'name' 속성을 동적으로 추출합니다.
        patient_name = None
        if survey_response.patient and hasattr(survey_response.patient, "name"):
            patient_name = survey_response.patient.name

        # 입력 데이터 요약 생성
        input_summary = prompt_builder.build_input_summary(
            survey_response, 
            patient_name=patient_name
        )
        #선택한 스케줄 유형이 있으면 데이터에 포함
        if schedule_type_ids:
            input_summary["schedule_type_ids"] = schedule_type_ids

        report = AIReport(
            survey_response_id=survey_response.id,
            user_id=survey_response.user_id,
            provider=provider,
            model_name=model_name,
            prompt_version=prompt_version,
            # [변경점 3] 추출된 환자 이름을 빌더에 주입하여 프롬프트 상의 실명을 원천 마스킹합니다.
            prompt_input_summary=input_summary,
            generation_status=AIReportGenerationStatus.PENDING.value,
        )
        db.add(report)
        db.flush()
        return report

    @staticmethod
    def mark_generating(report: AIReport) -> AIReport:
        AIReportService._require_status(
            report,
            expected=AIReportGenerationStatus.PENDING,
            action="mark report as generating",
        )
        report.generation_status = AIReportGenerationStatus.GENERATING.value
        report.error_message = None
        return report

    @staticmethod
    def store_generated_result(
        report: AIReport,
        result: dict[str, Any],
        token_usage: dict[str, Any] | None = None,
    ) -> AIReport:
        AIReportService._require_status(
            report,
            expected=AIReportGenerationStatus.GENERATING,
            action="store generated result",
        )
        # 주의: 이 시점의 result는 provider_response.result_dict()를 거쳐
        # weeklySchedule이 이미 "배열(list[DaySchedule])" 형태로 변환된 상태이다.
        # AIReportOutput.weeklySchedule은 이제 객체(WeeklySchedule, monday~sunday 필드)를
        # 기대하므로, 배열 형태를 그대로 검증하는 AIReportUpdateRequest를 사용해야 한다.
        from app.schemas.ai_report import AIReportUpdateRequest
        try:
            AIReportUpdateRequest.model_validate(result)
        except Exception as exc:
            return AIReportService.store_failed_result(report, f"Data validation failed: {str(exc)}")
        
        report.generation_status = AIReportGenerationStatus.GENERATED.value
        report.original_result = result
        report.token_usage = token_usage
        report.error_message = None
        report.generated_at = datetime.now(timezone.utc)
        return report

    @staticmethod
    def store_failed_result(report: AIReport, error_message: str) -> AIReport:
        if report.generation_status not in {
            AIReportGenerationStatus.PENDING.value,
            AIReportGenerationStatus.GENERATING.value,
        }:
            raise ValueError("Cannot mark report as failed from current status.")

        report.generation_status = AIReportGenerationStatus.FAILED.value
        report.error_message = AIReportService._safe_error_message(error_message)
        return report

    @staticmethod
    def _require_status(
        report: AIReport,
        *,
        expected: AIReportGenerationStatus,
        action: str,
    ) -> None:
        if report.generation_status != expected.value:
            raise ValueError(f"Cannot {action} from current status.")

    @staticmethod
    def _safe_error_message(error_message: str) -> str:
        cleaned = " ".join(str(error_message or "").split())
        if not cleaned:
            return "AI generation provider failed."

        lowered = cleaned.lower()
        if "timeout" in lowered or "timed out" in lowered:
            return "AI generation provider timed out."
        if (
            "invalid output" in lowered
            or "invalid structured output" in lowered
            or "validation error" in lowered
            or "field required" in lowered
        ):
            return "AI generation provider returned invalid output."
        if "identity check failed" in lowered:
            return "AI generation security baseline verification failed."
        return "AI generation provider failed."
    
    @staticmethod
    def request_ai_generation(
        db: Session,
        survey_response_id: UUID,
    ) -> AIReport:
        duplicate = AIReportService.get_duplicate_blocking_report(db, survey_response_id)
        if duplicate is not None:
            raise ValueError(
                "An active AI report already exists for this survey response."
            )

        return AIReportService.create_pending_report_from_response(db, survey_response_id)