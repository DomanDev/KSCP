import os
from types import SimpleNamespace

import pytest

from app.services.fake_ai_provider import DevelopmentFakeAIProvider
from app.services.openai_provider import (
    OpenAIProvider,
    OpenAIProviderConfigurationError,
    OpenAIProviderError,
)


def valid_output() -> dict:
    return DevelopmentFakeAIProvider().generate_report({}).result_dict()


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


class FakeCompletions:
    def __init__(self, response=None, error: Exception | None = None) -> None:
        self.response = response
        self.error = error
        self.calls: list[dict] = []

    def parse(self, **kwargs):
        self.calls.append(kwargs)
        if self.error is not None:
            raise self.error
        return self.response


class FakeOpenAIClient:
    def __init__(self, response=None, error: Exception | None = None) -> None:
        self.completions = FakeCompletions(response=response, error=error)
        self.beta = SimpleNamespace(
            chat=SimpleNamespace(completions=self.completions)
        )


def parsed_response(payload: dict, usage=None):
    return SimpleNamespace(
        choices=[
            SimpleNamespace(
                message=SimpleNamespace(parsed=payload, content=None)
            )
        ],
        usage=usage,
    )


def test_openai_provider_metadata_with_injected_client() -> None:
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        model_name="future-openai-model",
        timeout_seconds=15,
        prompt_version="care_report_v2",
        client=FakeOpenAIClient(),
    )

    assert provider.provider_name == "openai"
    assert provider.model_name == "future-openai-model"
    assert provider.timeout_seconds == 15
    assert provider.prompt_version == "care_report_v2"
    assert not hasattr(provider, "api_key")


def test_openai_provider_builds_provider_neutral_request() -> None:
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        prompt_version="care_report_v2",
    )
    request = provider.build_request(sanitized_input())

    assert request["request_version"] == "ai_report_request_v1"
    assert request["prompt_version"] == "care_report_v2"
    assert request["output_contract"]["format"] == "structured_care_report_v1"
    assert request["input"]["normalized_answers"] == {
        "mobility_level": "needs_support"
    }
    assert "messages" not in request
    assert "raw_answers" not in request["input"]
    assert "email" not in request["input"]
    assert "Sensitive free-text answer" not in str(request)


def test_openai_provider_generates_valid_structured_output_with_mock_client() -> None:
    output = valid_output()
    response = parsed_response(
        output,
        SimpleNamespace(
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

    assert provider_response.result_dict() == output
    assert provider_response.token_usage_dict() == {
        "prompt_tokens": 11,
        "completion_tokens": 22,
        "total_tokens": 33,
    }
    payload = fake_client.completions.calls[0]
    assert payload["model"] == "future-openai-model"
    assert payload["temperature"] == 0.5
    assert payload["response_format"].__name__ == "AIReportOutput"
    assert "Sensitive free-text answer" not in str(payload["messages"])
    assert "person@example.com" not in str(payload["messages"])


def test_openai_provider_maps_alternative_token_usage_names() -> None:
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(
            response=parsed_response(
                valid_output(),
                SimpleNamespace(
                    input_tokens=12,
                    output_tokens=23,
                    total_tokens=35,
                ),
            )
        ),
    )

    response = provider.generate_report(sanitized_input())

    assert response.token_usage_dict() == {
        "prompt_tokens": 12,
        "completion_tokens": 23,
        "total_tokens": 35,
    }


def test_openai_provider_rejects_invalid_structured_output() -> None:
    output = valid_output()
    output["weeklySchedule"] = output["weeklySchedule"][:6]
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(response=parsed_response(output)),
    )

    with pytest.raises(
        OpenAIProviderError,
        match="SCHEMA_VALIDATION_FAIL: Output does not match required schema.",
    ):
        provider.generate_report(sanitized_input())


def test_openai_provider_sanitizes_timeout_errors() -> None:
    class FakeTimeoutError(Exception):
        pass

    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(
            error=FakeTimeoutError("timeout with key sk-test-secret")
        ),
    )

    with pytest.raises(OpenAIProviderError, match="AI provider request timed out."):
        provider.generate_report(sanitized_input())


@pytest.mark.parametrize(
    ("error", "expected_message"),
    [
        (
            type("AuthenticationError", (Exception,), {})("auth failed sk-secret"),
            "AI provider authentication failed.",
        ),
        (
            type("PermissionDeniedError", (Exception,), {})("permission denied"),
            "AI provider permission denied.",
        ),
        (
            type("RateLimitError", (Exception,), {})("rate limited"),
            "AI provider rate limit exceeded.",
        ),
        (
            type("APIConnectionError", (Exception,), {})("connection failed"),
            "AI provider connection failed.",
        ),
        (
            type("BadRequestError", (Exception,), {})("prompt details"),
            "AI provider rejected request.",
        ),
    ],
)
def test_openai_provider_classifies_known_errors(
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
        (500, "AI provider internal server error."),
    ],
)
def test_openai_provider_classifies_status_without_raw_body(
    status_code: int,
    expected_message: str,
) -> None:
    class FakeAPIStatusError(Exception):
        def __init__(self) -> None:
            super().__init__("raw response with key sk-test-secret")
            self.status_code = status_code

    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(error=FakeAPIStatusError()),
    )

    with pytest.raises(OpenAIProviderError) as exc_info:
        provider.generate_report(sanitized_input())

    assert str(exc_info.value) == expected_message
    assert "sk-" not in str(exc_info.value)
    assert "raw response" not in str(exc_info.value)


def test_openai_provider_sanitizes_unknown_provider_errors() -> None:
    provider = OpenAIProvider(
        api_key="unit-test-openai-key",
        client=FakeOpenAIClient(
            error=RuntimeError("provider failed with key sk-test-secret")
        ),
    )

    with pytest.raises(OpenAIProviderError) as exc_info:
        provider.generate_report(sanitized_input())

    assert str(exc_info.value) == "AI provider request failed."
    assert "sk-" not in str(exc_info.value)


def test_openai_provider_requires_non_placeholder_api_key() -> None:
    with pytest.raises(OpenAIProviderConfigurationError):
        OpenAIProvider(api_key="replace-with-local-openai-key")


@pytest.mark.skipif(
    os.getenv("RUN_OPENAI_INTEGRATION_TESTS") != "1"
    or not os.getenv("OPENAI_API_KEY"),
    reason="Real OpenAI integration tests are opt-in only.",
)
def test_openai_provider_real_integration_opt_in_only() -> None:
    provider = OpenAIProvider(
        api_key=os.environ["OPENAI_API_KEY"],
        model_name=os.getenv("AI_MODEL_NAME", "gpt-4.1-mini"),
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
