import pytest

from app.services.openai_provider import OpenAIProvider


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


def test_openai_provider_scaffold_metadata_without_client() -> None:
    provider = OpenAIProvider(
        model_name="future-openai-model",
        timeout_seconds=15,
        prompt_version="care_report_v2",
    )

    assert provider.provider_name == "openai"
    assert provider.model_name == "future-openai-model"
    assert provider.timeout_seconds == 15
    assert provider.prompt_version == "care_report_v2"
    assert not hasattr(provider, "client")
    assert not hasattr(provider, "api_key")


def test_openai_provider_builds_provider_neutral_request() -> None:
    provider = OpenAIProvider(prompt_version="care_report_v2")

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


def test_openai_provider_generate_report_is_disabled() -> None:
    provider = OpenAIProvider()

    with pytest.raises(NotImplementedError, match="OpenAIProvider is not implemented yet."):
        provider.generate_report(sanitized_input())
