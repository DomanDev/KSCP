from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class EmailProviderResponse:
    provider_message_id: str | None = None
    status: str = "sent"


class EmailProvider(Protocol):
    provider_name: str

    def send_email(
        self,
        *,
        to: str,
        subject: str,
        body: str,
    ) -> EmailProviderResponse:
        """Send a safe notification email."""


class PlaceholderEmailProvider:
    provider_name = "placeholder"

    def send_email(
        self,
        *,
        to: str,
        subject: str,
        body: str,
    ) -> EmailProviderResponse:
        # default 개발/test provider는 실제 email을 보내지 않고 workflow만 검증한다.
        return EmailProviderResponse(provider_message_id="placeholder-message-id")


class DisabledEmailProvider:
    def __init__(self, provider_name: str) -> None:
        self.provider_name = provider_name

    def send_email(
        self,
        *,
        to: str,
        subject: str,
        body: str,
    ) -> EmailProviderResponse:
        raise NotImplementedError(f"{self.provider_name} email provider is not implemented yet.")
