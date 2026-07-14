from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID
from pydantic import ValidationError

from app.schemas.ai_report import AIReportOutput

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
        AIReportGenerationStatus.GENERATED.value,
    }

    @staticmethod
    def get_survey_response(db: Session, survey_response_id: UUID) -> SurveyResponse | None:
        return (
            db.query(SurveyResponse)
            .options(
                joinedload(SurveyResponse.survey).joinedload(Survey.questions),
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
            # provider에는 raw survey answer가 아니라 sanitized prompt_input_summary만 전달한다.
            provider_response = provider.generate_report(
                report.prompt_input_summary or {}
            )
            result = provider_response.result_dict()
            token_usage = provider_response.token_usage_dict()

            # 외부 provider 결과는 저장 전에 출력 계약을 검증한다.
            AIReportOutput.model_validate(result)

        except ValidationError:
            AIReportService.store_failed_result(
                report,
                "AI provider returned invalid structured output.",
            )
            return report

        except Exception as exc:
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
        provider: str = DEFAULT_PROVIDER,
        model_name: str | None = DEFAULT_MODEL_NAME,
        prompt_version: str = DEFAULT_PROMPT_VERSION,
        prompt_builder: type[SanitizedSurveyInputBuilder] = SanitizedSurveyInputBuilder,
    ) -> AIReport:
        survey_response = AIReportService.get_survey_response(db, survey_response_id)
        if survey_response is None:
            raise ValueError("Survey response not found.")

        report = AIReport(
            survey_response_id=survey_response.id,
            user_id=survey_response.user_id,
            provider=provider,
            model_name=model_name,
            prompt_version=prompt_version,
            prompt_input_summary=prompt_builder.build_input_summary(survey_response),
            generation_status=AIReportGenerationStatus.PENDING.value,
        )
        db.add(report)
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
        
        # original_result는 추적용 AI 원본이며, 사용자가 보는 최종본은 ReportRevision에 저장한다.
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
        # provider 예외 원문에는 prompt, secret, raw response가 섞일 수 있어 범주형 메시지만 저장한다.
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
        return "AI generation provider failed."
    
    @staticmethod
    def request_ai_generation(
        db: Session,
        survey_response_id: UUID,
    ) -> AIReport:
        #보호자의 AI 리포트 생성을 안전하게 접수.
        #이미 진행 중이거나 생성 완료된 동일 설문의 리포트가 있다면 예외를 발생시킴.
        # 중복 요청 차단 및 대기 상태 껍데기 생성 로직을 서비스 레이어로 캡슐화
        duplicate = AIReportService.get_duplicate_blocking_report(db, survey_response_id)
        if duplicate is not None:
            raise ValueError(
                "An active AI report already exists for this survey response."
            )

        return AIReportService.create_pending_report_from_response(db, survey_response_id)
