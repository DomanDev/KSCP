from copy import deepcopy

import pytest
from pydantic import ValidationError

from app.schemas.ai_report import (
    AI_REPORT_OUTPUT_FORMAT,
    AIProviderTokenUsage,
    AIReportOutput,
)
from app.services.ai_provider import AIProviderResponse
from app.services.ai_report_service import AIReportService
from app.services.fake_ai_provider import DevelopmentFakeAIProvider


def valid_report_payload() -> dict:
    return DevelopmentFakeAIProvider().generate_report({}).result_dict()


def test_ai_report_output_contract_accepts_expected_shape() -> None:
    payload = valid_report_payload()
    report = AIReportOutput.model_validate(payload)

    assert report.model_dump(mode="json") == payload
    assert len(report.weeklySchedule) == 7
    assert report.vipPlan.emergencyProtocol.first_action


def test_ai_report_output_contract_requires_exactly_seven_days() -> None:
    payload = valid_report_payload()
    payload["weeklySchedule"] = payload["weeklySchedule"][:6]

    with pytest.raises(ValidationError):
        AIReportOutput.model_validate(payload)


def test_ai_report_output_contract_rejects_unknown_priority() -> None:
    payload = valid_report_payload()
    payload["weeklySchedule"][0]["tasks"][0]["priority"] = "긴급"

    with pytest.raises(ValidationError):
        AIReportOutput.model_validate(payload)


def test_ai_report_output_contract_normalizes_provider_format() -> None:
    payload = valid_report_payload()
    payload["format"] = "provider_specific_format"

    report = AIReportOutput.model_validate(payload)

    assert report.format == AI_REPORT_OUTPUT_FORMAT


def test_provider_response_normalizes_result_and_token_usage() -> None:
    payload = valid_report_payload()
    response = AIProviderResponse(
        result=deepcopy(payload),
        token_usage={
            "prompt_tokens": 10,
            "completion_tokens": 20,
            "total_tokens": 30,
            "provider_request_id": "safe-id",
        },
    )

    assert response.result_dict() == payload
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

    assert message == "AI generation provider failed."
    assert "sk-" not in message
    assert "raw prompt" not in message


def test_timeout_and_retry_policy_are_explicit_defaults() -> None:
    assert AIReportService.PROVIDER_TIMEOUT_SECONDS > 0
    assert AIReportService.AUTOMATIC_RETRIES_ENABLED is False
