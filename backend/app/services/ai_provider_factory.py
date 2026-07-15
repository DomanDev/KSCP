from __future__ import annotations

from app.core.config import Settings, settings
from app.services.ai_provider import (
    AIProvider,
    DisabledAIProvider,
    PlaceholderAIProvider,
)
from app.services.fake_ai_provider import DevelopmentFakeAIProvider
from app.services.openai_provider import (
    OpenAIProvider,
    OpenAIProviderConfigurationError,
)


class AIProviderConfigurationError(ValueError):
    pass


def get_configured_ai_provider(
    config: Settings = settings,
) -> AIProvider:
    provider_name = (
        config.AI_PROVIDER or "placeholder"
    ).strip().lower()

    model_name = config.AI_MODEL_NAME or None

    if provider_name == "placeholder":
        # 외부 AI 호출 없이 실패 상태를 확인하기 위한 기본 Provider입니다.
        return PlaceholderAIProvider(
            model_name=model_name,
        )

    if provider_name == "fake":
        # 고정 결과 Provider는 개발 환경에서만 사용할 수 있습니다.
        if config.environment.strip().lower() != "dev":
            raise AIProviderConfigurationError(
                "Fake AI provider is only available in dev environment."
            )

        return DevelopmentFakeAIProvider(
            model_name=model_name,
        )

    if provider_name == "openai":
        try:
            return OpenAIProvider(
                api_key=config.OPENAI_API_KEY,
                model_name=model_name,
                timeout_seconds=(
                    config.AI_PROVIDER_TIMEOUT_SECONDS
                ),
                prompt_version=config.AI_PROMPT_VERSION,
            )
        except OpenAIProviderConfigurationError as exc:
            raise AIProviderConfigurationError(
                str(exc)
            ) from None

    if provider_name == "snowflake":
        return DisabledAIProvider(
            provider_name=provider_name,
            model_name=model_name,
        )

    raise AIProviderConfigurationError(
        "Unsupported AI provider configuration."
    )