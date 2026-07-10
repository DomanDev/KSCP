from __future__ import annotations

from app.core.config import Settings, settings
from app.services.ai_provider import AIProvider, DisabledAIProvider, PlaceholderAIProvider
from app.services.openai_provider import OpenAIProvider, OpenAIProviderConfigurationError


class AIProviderConfigurationError(ValueError):
    pass


def get_configured_ai_provider(config: Settings = settings) -> AIProvider:
    provider_name = (config.AI_PROVIDER or "placeholder").strip().lower()
    model_name = config.AI_MODEL_NAME or None

    if provider_name == "placeholder":
        # normal development/tests의 safe default: 외부 AI 호출 없음.
        return PlaceholderAIProvider(model_name=model_name)

    if provider_name == "openai":
        try:
            # OPENAI_API_KEY는 AI_PROVIDER=openai를 실제 선택할 때만 요구한다.
            return OpenAIProvider(
                api_key=config.OPENAI_API_KEY,
                model_name=model_name,
                timeout_seconds=config.AI_PROVIDER_TIMEOUT_SECONDS,
                prompt_version=config.AI_PROMPT_VERSION,
            )
        except OpenAIProviderConfigurationError as exc:
            raise AIProviderConfigurationError(str(exc)) from None

    if provider_name == "snowflake":
        return DisabledAIProvider(provider_name=provider_name, model_name=model_name)

    raise AIProviderConfigurationError("Unsupported AI provider configuration.")
