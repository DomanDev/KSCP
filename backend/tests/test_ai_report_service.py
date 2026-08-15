from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pytest

from app.db.session import SessionLocal
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.patient import Patient
from app.models.survey import (
    Survey,
    SurveyQuestion,
    SurveyQuestionType,
    SurveyResponse,
    SurveyResponseStatus,
)
from app.models.user import User, UserRole
from app.services.ai_provider import AIProviderResponse, PlaceholderAIProvider
from app.services.ai_report_service import AIReportService
from app.services.auth_service import AuthService
from app.services.fake_ai_provider import DevelopmentFakeAIProvider
from app.services.prompt_builder import SanitizedSurveyInputBuilder


def valid_report_payload() -> dict:
    return DevelopmentFakeAIProvider().generate_report({}).result_dict()


def test_approved_narrative_fields_are_sanitized_for_ai_input() -> None:
    questions = {
        key: type("Question", (), {"question_type": "TEXTAREA"})()
        for key in SanitizedSurveyInputBuilder.APPROVED_NARRATIVE_KEYS
    }
    answers = {
        "diseasePrecaution": "  혼자 외출하지 않도록   확인 ",
        "unexpectedManual": "보호자와 합의한 진정 루틴 사용",
        "foodPreference": "부드러운 음식 선호",
        "sleepPatternDetail": "취침 전 조도를 낮춤",
    }

    (
        structured_facts,
        user_narrative_notes,
        excluded,
    ) = (
        SanitizedSurveyInputBuilder
        ._build_normalized_answers(
            answers,
            questions,
        )
    )

    assert structured_facts == {}

    assert user_narrative_notes == {
        "diseasePrecaution": (
            "혼자 외출하지 않도록 확인"
        ),
        "foodPreference": (
            "부드러운 음식 선호"
        ),
        "sleepPatternDetail": (
            "취침 전 조도를 낮춤"
        ),
        "unexpectedManual": (
            "보호자와 합의한 "
            "진정 루틴 사용"
        ),
    }

    assert excluded == []


def test_approved_narrative_field_over_limit_is_excluded() -> None:
    questions = {
        "diseasePrecaution": type(
            "Question",
            (),
            {"question_type": "TEXTAREA"},
        )()
    }

    (
        structured_facts,
        user_narrative_notes,
        excluded,
    ) = (
        SanitizedSurveyInputBuilder
        ._build_normalized_answers(
            {
                "diseasePrecaution": (
                    "x"
                    * (
                        SanitizedSurveyInputBuilder
                        .MAX_NARRATIVE_LENGTH
                        + 1
                    )
                )
            },
            questions,
        )
    )

    assert structured_facts == {}
    assert user_narrative_notes == {}
    assert excluded == [
        "diseasePrecaution"
    ]


class SuccessfulFakeProvider:
    provider_name = "fake-provider"
    model_name = "fake-model-v1"

    def generate_report(self, prompt_input: dict) -> AIProviderResponse:
        assert prompt_input["answer_keys"] == ["care_needed_reason", "mobility_level"]
        assert (prompt_input["normalized_answers"] == 
            {
                "structured_facts": {
                    "mobility_level": (
                        "needs_support"
                    ),
                },
                "user_narrative_notes": {
                    "care_needed_reason": (
                        "Sensitive answer "
                        "should not be in "
                        "summary."
                    ),
                },
            }
        )
        return AIProviderResponse(
            result=DevelopmentFakeAIProvider().generate_report({}).result,
            token_usage={"total_tokens": 12},
        )


class FailingFakeProvider:
    provider_name = "fake-provider"
    model_name = "fake-model-v1"

    def generate_report(self, prompt_input: dict) -> AIProviderResponse:
        raise RuntimeError("provider failed with key sk-test-secret-value")


class InvalidOutputFakeProvider:
    provider_name = "fake-provider"
    model_name = "fake-model-v1"

    def generate_report(self, prompt_input: dict) -> AIProviderResponse:
        return AIProviderResponse(result={"summary": "Missing required contract fields."})


@pytest.fixture()
def ai_report_context():
    db = SessionLocal()
    user_email = f"ai-report-{uuid.uuid4()}@example.com"

    user = User(
        email=user_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    survey = Survey(
        title=f"AI Report Service Test {uuid.uuid4()}",
        description="Test survey without patient data.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([user, survey])
        db.flush()

        patient = Patient(guardian_id=user.id, name="AI Service Test Patient", profile={})
        db.add(patient)
        db.flush()

        question = SurveyQuestion(
            survey_id=survey.id,
            question_key="care_needed_reason",
            question_text="Care reason",
            question_type=SurveyQuestionType.TEXTAREA.value,
            is_required=True,
            display_order=1,
        )
        db.add(question)
        structured_question = SurveyQuestion(
            survey_id=survey.id,
            question_key="mobility_level",
            question_text="Mobility level",
            question_type=SurveyQuestionType.SINGLE_CHOICE.value,
            options={"choices": ["independent", "needs_support"]},
            is_required=True,
            display_order=2,
        )
        db.add(structured_question)
        db.flush()

        survey_response = SurveyResponse(
            user_id=user.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={
                "care_needed_reason": "Sensitive answer should not be in summary.",
                "mobility_level": "needs_support",
            },
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.commit()
        db.refresh(survey_response)

        yield db, user, survey_response
    finally:
        db.rollback()
        db.query(AIReport).filter(AIReport.user_id == user.id).delete()
        db.query(SurveyResponse).filter(SurveyResponse.user_id == user.id).delete()
        db.query(Patient).filter(Patient.id == patient.id).delete()
        db.query(SurveyQuestion).filter(SurveyQuestion.survey_id == survey.id).delete()
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(User.email == user_email).delete()
        db.commit()
        db.close()


def test_create_pending_report_uses_survey_response_user_id(ai_report_context) -> None:
    db, user, survey_response = ai_report_context

    report = AIReportService.create_pending_report_from_response(db, survey_response.id)
    db.commit()
    db.refresh(report)

    assert report.user_id == user.id
    assert report.survey_response_id == survey_response.id
    assert report.generation_status == AIReportGenerationStatus.PENDING.value
    assert report.provider == AIReportService.DEFAULT_PROVIDER
    assert report.prompt_input_summary["input_version"] == "survey_response_ai_input_v1"
    assert report.prompt_input_summary["answer_keys"] == ["care_needed_reason", "mobility_level"]
    assert (report.prompt_input_summary["normalized_answers"] == 
                {
                    "structured_facts": {
                        "mobility_level": (
                            "needs_support"
                        ),
                    },
                    "user_narrative_notes": {
                        "care_needed_reason": (
                            "Sensitive answer "
                            "should not be in "
                            "summary."
                        ),
                    },
                }
            )
    assert report.prompt_input_summary["excluded_fields"] == []


def test_ai_report_status_transitions(ai_report_context) -> None:
    db, _, survey_response = ai_report_context
    report = AIReportService.create_pending_report_from_response(db, survey_response.id)

    AIReportService.mark_generating(report)
    assert report.generation_status == AIReportGenerationStatus.GENERATING.value

    payload = valid_report_payload()
    AIReportService.store_generated_result(
        report,
        payload,
        token_usage={"total_tokens": 10},
    )

    assert report.generation_status == AIReportGenerationStatus.GENERATED.value
    assert report.original_result == payload
    assert report.token_usage == {"total_tokens": 10}
    assert report.generated_at is not None

    with pytest.raises(ValueError):
        AIReportService.mark_generating(report)


def test_generate_report_with_provider_stores_success_result(ai_report_context) -> None:
    db, _, survey_response = ai_report_context
    report = AIReportService.create_pending_report_from_response(db, survey_response.id)
    db.commit()
    db.refresh(report)

    generated = AIReportService.generate_report_with_provider(
        db,
        report.id,
        SuccessfulFakeProvider(),
    )
    db.commit()
    db.refresh(generated)

    assert generated.generation_status == AIReportGenerationStatus.GENERATED.value
    assert generated.provider == "fake-provider"
    assert generated.model_name == "fake-model-v1"
    assert generated.original_result == valid_report_payload()
    assert generated.token_usage == {"total_tokens": 12}
    assert generated.error_message is None
    assert generated.generated_at is not None


def test_generate_report_with_provider_stores_safe_failure(
    ai_report_context,
    capsys: pytest.CaptureFixture[str],
) -> None:
    db, _, survey_response = ai_report_context
    report = AIReportService.create_pending_report_from_response(db, survey_response.id)
    db.commit()
    db.refresh(report)

    failed = AIReportService.generate_report_with_provider(
        db,
        report.id,
        FailingFakeProvider(),
    )
    db.commit()
    db.refresh(failed)

    assert failed.generation_status == AIReportGenerationStatus.FAILED.value
    assert failed.provider == "fake-provider"
    assert failed.model_name == "fake-model-v1"
    assert failed.original_result is None
    assert failed.token_usage is None
    assert failed.generated_at is None
    assert failed.error_message == "AI generation provider failed."
    assert "sk-" not in failed.error_message
    assert "sk-test-secret-value" not in failed.error_message
    captured = capsys.readouterr()
    assert "sk-test-secret-value" not in captured.out
    assert "sk-test-secret-value" not in captured.err


def test_generate_report_with_provider_stores_failed_for_invalid_output(
    ai_report_context,
) -> None:
    db, _, survey_response = ai_report_context
    report = AIReportService.create_pending_report_from_response(db, survey_response.id)
    db.commit()
    db.refresh(report)

    failed = AIReportService.generate_report_with_provider(
        db,
        report.id,
        InvalidOutputFakeProvider(),
    )
    db.commit()
    db.refresh(failed)

    assert failed.generation_status == AIReportGenerationStatus.FAILED.value
    assert failed.original_result is None
    assert failed.generated_at is None
    assert failed.error_message == "AI generation provider returned invalid output."


@pytest.mark.parametrize(
    "status_value",
    [
        AIReportGenerationStatus.GENERATING.value,
        AIReportGenerationStatus.GENERATED.value,
        AIReportGenerationStatus.FAILED.value,
    ],
)
def test_generate_report_with_provider_rejects_non_pending_status(
    ai_report_context,
    status_value: str,
) -> None:
    db, _, survey_response = ai_report_context
    report = AIReportService.create_pending_report_from_response(db, survey_response.id)
    report.generation_status = status_value
    db.commit()
    db.refresh(report)

    with pytest.raises(ValueError):
        AIReportService.generate_report_with_provider(
            db,
            report.id,
            SuccessfulFakeProvider(),
        )


def test_generate_report_with_provider_rejects_missing_report(ai_report_context) -> None:
    db, _, _ = ai_report_context

    with pytest.raises(ValueError):
        AIReportService.generate_report_with_provider(
            db,
            uuid.uuid4(),
            SuccessfulFakeProvider(),
        )


@pytest.mark.parametrize(
    ("raw_error", "expected_safe_error"),
    [
        (
            " provider failed with key sk-secret-value and raw response body " * 20,
            "AI generation provider failed.",
        ),
        (
            "Request timed out while sending prompt with key sk-secret-value",
            "AI generation provider timed out.",
        ),
        (
            "Invalid structured output: raw provider response contained malformed JSON",
            "AI generation provider returned invalid output.",
        ),
    ],
)
def test_failed_result_stores_conservative_safe_error(
    ai_report_context,
    raw_error: str,
    expected_safe_error: str,
) -> None:
    db, _, survey_response = ai_report_context
    report = AIReportService.create_pending_report_from_response(db, survey_response.id)

    AIReportService.store_failed_result(report, raw_error)

    assert report.generation_status == AIReportGenerationStatus.FAILED.value
    assert report.error_message == expected_safe_error
    assert "sk-" not in report.error_message
    assert "raw provider response" not in report.error_message
    assert "prompt" not in report.error_message


def test_placeholder_provider_does_not_call_ai() -> None:
    provider = PlaceholderAIProvider()

    with pytest.raises(NotImplementedError):
        provider.generate_report({"answer_keys": ["care_needed_reason"]})
