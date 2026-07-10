from __future__ import annotations

from app.core.config import Settings, settings
from app.services.email_provider import (
    DisabledEmailProvider,
    EmailProvider,
    PlaceholderEmailProvider,
)


class EmailProviderConfigurationError(ValueError):
    pass


def get_configured_email_provider(config: Settings = settings) -> EmailProvider:
    provider_name = (config.EMAIL_PROVIDER or "placeholder").strip().lower()

    if provider_name == "placeholder":
        return PlaceholderEmailProvider()

    if provider_name in {"smtp", "gmail", "sendgrid"}:
        # future provider 이름은 예약하지만 credential 검증/외부 발송은 아직 활성화하지 않는다.
        return DisabledEmailProvider(provider_name=provider_name)

    raise EmailProviderConfigurationError("Unsupported email provider configuration.")
