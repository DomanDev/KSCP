import json
import os
from types import SimpleNamespace

import pytest

from app.services.openai_provider import (
    OpenAIProvider,
    OpenAIProviderConfigurationError,
    OpenAIProviderError,
)


VALID_OUTPUT = {
    "format": "structured_care_report_v1",
    "summary": "A short structured care summary.",
    "risk_level": "low",
    "care_needs": {"mobility": "needs_support"},
    "recommendations": ["Review care support options."],
    "next_steps": ["Admin should review this generated draft."],
    "disclaimer": "This AI-generated result requires admin review before user access.",
}


def sanitized_input() -> dict:
    return {
        "input_version": "survey_response_ai_input_v1",
        "survey_response_id": "response-id",
        "survey_id": "survey-id",
        "answer_count": 2,
        "answer_keys": ["mobility_level", "additional_notes"],
        "question_count": 2,
        "question_type_counts": {"SINGLE_CHOICE": 1, "TEXTAREA": 1},
        "normalized_answers": {"mobility_level": "needs_support"},
        "excluded_fields": ["additional_notes"],
        "raw_answers": {"additional_notes": "Sensitive free-text answer"},
        "email": "person@example.com",
        "messages": [{"role": "user", "content": "provider-specific payload"}],
    }


class FakeResponses:
    def __init__(self, response=None, error: Exception | None = None) -> None:
        self.response = response
        self.error = error
        self.calls = []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return self.response


class FakeOpenAIClient:
    def __init__(self, response=None, error: Exception | None = None) -> None:
        self.responses = FakeResponses(response=response, error=error)


def test_openai_provider_metadata_with_injected_client() -> None:
    fake_client = FakeOpenAIClient()
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        model_name="future-openai-model",
        timeout_seconds=15,
        prompt_version="care_report_v2",
        client=fake_client,
    )

    assert provider.provider_name == "openai"
    assert provider.model_name == "future-openai-model"
    assert provider.timeout_seconds == 15
    assert provider.prompt_version == "care_report_v2"
    assert not hasattr(provider, "api_key")


def test_openai_provider_builds_provider_neutral_request() -> None:
    provider = OpenAIProvider(api_key="unit-test-openai-key", prompt_version="care_report_v2")

    request = provider.build_request(sanitized_input())

    assert request["request_version"] == "ai_report_request_v1"
    assert request["prompt_version"] == "care_report_v2"
    assert request["output_contract"]["format"] == "structured_care_report_v1"
    assert request["input"]["normalized_answers"] == {"mobility_level": "needs_support"}
    assert request["input"]["excluded_fields"] == ["additional_notes"]
    assert "messages" not in request
    assert "raw_answers" not in request["input"]
    assert "email" not in request["input"]
    assert "Sensitive free-text answer" not in str(request)
    assert "person@example.com" not in str(request)


def test_openai_provider_generates_valid_structured_output_with_mock_client() -> None:
    response = SimpleNamespace(
        output_text=json.dumps(VALID_OUTPUT),
        usage=SimpleNamespace(
            prompt_tokens=11,
            completion_tokens=22,
            total_tokens=33,
        ),
    )
    fake_client = FakeOpenAIClient(response=response)
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        model_name="future-openai-model",
        timeout_seconds=10,
        prompt_version="care_report_v2",
        client=fake_client,
    )

    provider_response = provider.generate_report(sanitized_input())

    assert provider_response.result_dict() == VALID_OUTPUT
    assert provider_response.token_usage_dict() == {
        "prompt_tokens": 11,
        "completion_tokens": 22,
        "total_tokens": 33,
    }
    payload = fake_client.responses.calls[0]
    assert payload["model"] == "future-openai-model"
    assert payload["temperature"] == 0.2
    assert payload["text"]["format"]["type"] == "json_schema"
    assert "messages" not in payload
    assert "Sensitive free-text answer" not in payload["input"]
    assert "person@example.com" not in payload["input"]


def test_openai_provider_maps_responses_api_token_usage_names() -> None:
    response = SimpleNamespace(
        output_text=json.dumps(VALID_OUTPUT),
        usage=SimpleNamespace(
            input_tokens=12,
            output_tokens=23,
            total_tokens=35,
        ),
    )
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(response=response),
    )

    provider_response = provider.generate_report(sanitized_input())

    assert provider_response.token_usage_dict() == {
        "prompt_tokens": 12,
        "completion_tokens": 23,
        "total_tokens": 35,
    }


def test_openai_provider_rejects_invalid_structured_output() -> None:
    response = SimpleNamespace(
        output_text=json.dumps({**VALID_OUTPUT, "risk_level": "critical"}),
        usage=None,
    )
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(response=response),
    )

    with pytest.raises(
        OpenAIProviderError,
        match="AI provider returned invalid structured output.",
    ):
        provider.generate_report(sanitized_input())


def test_openai_provider_sanitizes_timeout_errors() -> None:
    class FakeTimeoutError(Exception):
        pass

    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(error=FakeTimeoutError("timeout with key sk-test-secret")),
    )

    with pytest.raises(OpenAIProviderError, match="AI provider request timed out."):
        provider.generate_report(sanitized_input())


@pytest.mark.parametrize(
    ("error", "expected_message"),
    [
        (type("AuthenticationError", (Exception,), {})("auth failed sk-test-secret"), "AI provider authentication failed."),
        (type("PermissionDeniedError", (Exception,), {})("permission denied"), "AI provider permission denied."),
        (type("RateLimitError", (Exception,), {})("rate limited"), "AI provider rate limit exceeded."),
        (type("APIConnectionError", (Exception,), {})("connection failed"), "AI provider connection failed."),
        (type("BadRequestError", (Exception,), {})("bad request with prompt details"), "AI provider rejected request."),
    ],
)
def test_openai_provider_classifies_known_openai_error_names(
    error: Exception,
    expected_message: str,
) -> None:
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(error=error),
    )

    with pytest.raises(OpenAIProviderError) as exc_info:
        provider.generate_report(sanitized_input())

    assert str(exc_info.value) == expected_message
    assert "sk-" not in str(exc_info.value)
    assert "prompt details" not in str(exc_info.value)


@pytest.mark.parametrize(
    ("status_code", "expected_message"),
    [
        (401, "AI provider authentication failed."),
        (403, "AI provider permission denied."),
        (429, "AI provider rate limit exceeded."),
        (400, "AI provider rejected request."),
        (500, "AI provider request failed."),
    ],
)
def test_openai_provider_classifies_status_code_without_raw_body(
    status_code: int,
    expected_message: str,
) -> None:
    class FakeAPIStatusError(Exception):
        def __init__(self) -> None:
            super().__init__("raw provider response with key sk-test-secret")
            self.status_code = status_code

    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(error=FakeAPIStatusError()),
    )

    with pytest.raises(OpenAIProviderError) as exc_info:
        provider.generate_report(sanitized_input())

    assert str(exc_info.value) == expected_message
    assert "sk-" not in str(exc_info.value)
    assert "raw provider response" not in str(exc_info.value)


def test_openai_provider_sanitizes_provider_errors() -> None:
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(error=RuntimeError("provider failed with key sk-test-secret")),
    )

    with pytest.raises(OpenAIProviderError) as exc_info:
        provider.generate_report(sanitized_input())

    assert str(exc_info.value) == "AI provider request failed."
    assert "sk-" not in str(exc_info.value)


def test_openai_provider_requires_non_placeholder_api_key() -> None:
    with pytest.raises(OpenAIProviderConfigurationError, match="OpenAI API key is required"):
        OpenAIProvider(api_key="replace-with-local-openai-key")


@pytest.mark.skipif(
    os.getenv("RUN_OPENAI_INTEGRATION_TESTS") != "1" or not os.getenv("OPENAI_API_KEY"),
    reason="Real OpenAI integration tests are opt-in only.",
)
def test_openai_provider_real_integration_opt_in_only() -> None:
    provider = OpenAIProvider(
        api_key=os.environ["OPENAI_API_KEY"],
        model_name=os.getenv("AI_MODEL_NAME", "gpt-4o-mini"),
        timeout_seconds=30,
    )

    response = provider.generate_report(
        {
            "input_version": "survey_response_ai_input_v1",
            "survey_response_id": "integration-test-response",
            "survey_id": "integration-test-survey",
            "answer_count": 1,
            "answer_keys": ["mobility_level"],
            "question_count": 1,
            "question_type_counts": {"SINGLE_CHOICE": 1},
            "normalized_answers": {"mobility_level": "independent"},
            "excluded_fields": [],
        }
    )

    assert response.result_dict()["format"] == "structured_care_report_v1"
