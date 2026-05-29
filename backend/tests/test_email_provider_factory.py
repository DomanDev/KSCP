from types import SimpleNamespace

import pytest

from app.services.email_provider import (
    DisabledEmailProvider,
    EmailProviderResponse,
    PlaceholderEmailProvider,
)
from app.services.email_provider_factory import (
    EmailProviderConfigurationError,
    get_configured_email_provider,
)


def test_placeholder_email_provider_is_default() -> None:
    provider = get_configured_email_provider(SimpleNamespace(EMAIL_PROVIDER=""))

    assert isinstance(provider, PlaceholderEmailProvider)


def test_placeholder_email_provider_returns_deterministic_response() -> None:
    provider = PlaceholderEmailProvider()

    response = provider.send_email(
        to="user@example.com",
        subject="Your care report is ready",
        body="Your care report is ready. Please log in to your account to view it.",
    )

    assert response == EmailProviderResponse(
        provider_message_id="placeholder-message-id"
    )


@pytest.mark.parametrize("provider_name", ["smtp", "gmail", "sendgrid"])
def test_real_email_providers_are_disabled_for_now(provider_name: str) -> None:
    provider = get_configured_email_provider(
        SimpleNamespace(EMAIL_PROVIDER=provider_name)
    )

    assert isinstance(provider, DisabledEmailProvider)
    with pytest.raises(NotImplementedError):
        provider.send_email(
            to="user@example.com",
            subject="Your care report is ready",
            body="Your care report is ready. Please log in to your account to view it.",
        )


def test_unknown_email_provider_fails_safely() -> None:
    with pytest.raises(EmailProviderConfigurationError):
        get_configured_email_provider(SimpleNamespace(EMAIL_PROVIDER="unknown"))
