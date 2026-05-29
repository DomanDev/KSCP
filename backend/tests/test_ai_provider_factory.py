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
):
    return SimpleNamespace(
        AI_PROVIDER=provider,
        AI_MODEL_NAME=model_name,
        AI_PROMPT_VERSION=prompt_version,
        AI_PROVIDER_TIMEOUT_SECONDS=timeout_seconds,
    )


def test_factory_returns_placeholder_by_default() -> None:
    provider = get_configured_ai_provider(config("placeholder", "placeholder-model"))

    assert isinstance(provider, PlaceholderAIProvider)
    assert provider.provider_name == "placeholder"
    assert provider.model_name == "placeholder-model"


def test_factory_returns_openai_scaffold_without_external_client() -> None:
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
    assert not hasattr(provider, "client")
    assert not hasattr(provider, "api_key")


def test_factory_returns_disabled_snowflake_provider() -> None:
    provider = get_configured_ai_provider(config("snowflake", "future-model"))

    assert isinstance(provider, DisabledAIProvider)
    assert provider.provider_name == "snowflake"
    assert provider.model_name == "future-model"
    with pytest.raises(NotImplementedError):
        provider.generate_report({"input_version": "survey_response_ai_input_v1"})


def test_openai_scaffold_does_not_require_provider_secret_setting() -> None:
    provider = get_configured_ai_provider(config("openai", "future-openai-model"))

    assert isinstance(provider, OpenAIProvider)
    with pytest.raises(NotImplementedError, match="OpenAIProvider is not implemented yet."):
        provider.generate_report({"input_version": "survey_response_ai_input_v1"})


def test_factory_rejects_unknown_provider() -> None:
    with pytest.raises(AIProviderConfigurationError):
        get_configured_ai_provider(config("unexpected-provider"))
