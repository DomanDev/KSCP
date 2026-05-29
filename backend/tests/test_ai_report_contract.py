import pytest
from pydantic import ValidationError

from app.schemas.ai_report import (
    AI_REPORT_OUTPUT_FORMAT,
    AIProviderTokenUsage,
    AIReportOutput,
)
from app.services.ai_provider import AIProviderResponse
from app.services.ai_report_service import AIReportService


def valid_report_payload() -> dict:
    return {
        "format": AI_REPORT_OUTPUT_FORMAT,
        "summary": "Structured internal care report summary.",
        "risk_level": "medium",
        "care_needs": {"mobility": "needs_support"},
        "recommendations": ["Review home support options."],
        "next_steps": ["Admin should review this AI-generated draft."],
        "disclaimer": "This AI-generated result requires admin review before user access.",
    }


def test_ai_report_output_contract_accepts_expected_shape() -> None:
    report = AIReportOutput.model_validate(valid_report_payload())

    assert report.model_dump(mode="json") == valid_report_payload()


@pytest.mark.parametrize("risk_level", ["low", "medium", "high", "unknown"])
def test_ai_report_output_contract_allows_expected_risk_levels(risk_level: str) -> None:
    payload = {**valid_report_payload(), "risk_level": risk_level}

    report = AIReportOutput.model_validate(payload)

    assert report.risk_level.value == risk_level


def test_ai_report_output_contract_rejects_unknown_risk_level() -> None:
    payload = {**valid_report_payload(), "risk_level": "critical"}

    with pytest.raises(ValidationError):
        AIReportOutput.model_validate(payload)


def test_ai_report_output_contract_rejects_wrong_format() -> None:
    payload = {**valid_report_payload(), "format": "provider_specific_format"}

    with pytest.raises(ValidationError):
        AIReportOutput.model_validate(payload)


def test_ai_report_output_contract_requires_admin_review_disclaimer() -> None:
    payload = {**valid_report_payload(), "disclaimer": "General informational text only."}

    with pytest.raises(ValidationError):
        AIReportOutput.model_validate(payload)


def test_provider_response_normalizes_result_and_token_usage() -> None:
    response = AIProviderResponse(
        result=valid_report_payload(),
        token_usage={
            "prompt_tokens": 10,
            "completion_tokens": 20,
            "total_tokens": 30,
            "provider_request_id": "safe-id",
        },
    )

    assert response.result_dict() == valid_report_payload()
    assert response.token_usage_dict() == {
        "prompt_tokens": 10,
        "completion_tokens": 20,
        "total_tokens": 30,
        "provider_request_id": "safe-id",
    }


def test_token_usage_is_optional_and_json_friendly() -> None:
    usage = AIProviderTokenUsage.model_validate({"total_tokens": 5})

    assert usage.model_dump(mode="json", exclude_none=True) == {"total_tokens": 5}


def test_error_sanitization_hides_raw_secret_like_values() -> None:
    message = AIReportService._safe_error_message(
        "provider failed with key sk-test-secret and raw prompt"
    )

    assert "sk-" not in message
    assert "sk-test-secret" not in message
    assert "raw prompt" not in message
    assert message == "AI generation provider failed."


def test_timeout_and_retry_policy_are_explicit_defaults() -> None:
    assert AIReportService.PROVIDER_TIMEOUT_SECONDS > 0
    assert AIReportService.AUTOMATIC_RETRIES_ENABLED is False
