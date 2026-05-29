from types import SimpleNamespace

import pytest

from app.services.ai_provider import DisabledAIProvider, PlaceholderAIProvider
from app.services.ai_provider_factory import (
    AIProviderConfigurationError,
    get_configured_ai_provider,
)
from app.services.openai_provider import OpenAIProvider


def config(
    provider: str,
    model_name: str = "test-model",
    prompt_version: str = "care_report_v1",
    timeout_seconds: int = 30,
    openai_api_key: str = "unit-test-openai-key",
):
    return SimpleNamespace(
        AI_PROVIDER=provider,
        AI_MODEL_NAME=model_name,
        AI_PROMPT_VERSION=prompt_version,
        AI_PROVIDER_TIMEOUT_SECONDS=timeout_seconds,
        OPENAI_API_KEY=openai_api_key,
    )


def test_factory_returns_placeholder_by_default() -> None:
    provider = get_configured_ai_provider(config("placeholder", "placeholder-model"))

    assert isinstance(provider, PlaceholderAIProvider)
    assert provider.provider_name == "placeholder"
    assert provider.model_name == "placeholder-model"


def test_factory_returns_openai_provider_without_external_client() -> None:
    provider = get_configured_ai_provider(
        config(
            "openai",
            "future-openai-model",
            prompt_version="care_report_v2",
            timeout_seconds=12,
        )
    )

    assert isinstance(provider, OpenAIProvider)
    assert provider.provider_name == "openai"
    assert provider.model_name == "future-openai-model"
    assert provider.prompt_version == "care_report_v2"
    assert provider.timeout_seconds == 12
    assert not hasattr(provider, "api_key")


def test_factory_returns_disabled_snowflake_provider() -> None:
    provider = get_configured_ai_provider(config("snowflake", "future-model"))

    assert isinstance(provider, DisabledAIProvider)
    assert provider.provider_name == "snowflake"
    assert provider.model_name == "future-model"
    with pytest.raises(NotImplementedError):
        provider.generate_report({"input_version": "survey_response_ai_input_v1"})


def test_factory_requires_openai_key_only_for_openai_provider() -> None:
    with pytest.raises(
        AIProviderConfigurationError,
        match="OpenAI API key is required",
    ):
        get_configured_ai_provider(
            config(
                "openai",
                "future-openai-model",
                openai_api_key="replace-with-local-openai-key",
            )
        )


def test_placeholder_does_not_require_openai_key() -> None:
    provider = get_configured_ai_provider(
        config(
            "placeholder",
            "placeholder-model",
            openai_api_key="replace-with-local-openai-key",
        )
    )

    assert isinstance(provider, PlaceholderAIProvider)


def test_factory_rejects_unknown_provider() -> None:
    with pytest.raises(AIProviderConfigurationError):
        get_configured_ai_provider(config("unexpected-provider"))
