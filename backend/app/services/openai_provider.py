from __future__ import annotations

from typing import Any

from app.services.ai_provider import AIProviderResponse
from app.services.ai_request_builder import AIReportRequestBuilder


class OpenAIProvider:
    """Disabled OpenAI scaffold for the future external provider integration."""

    provider_name = "openai"

    def __init__(
        self,
        *,
        model_name: str | None = None,
        timeout_seconds: int = 30,
        prompt_version: str = "care_report_v1",
    ) -> None:
        self.model_name = model_name
        self.timeout_seconds = timeout_seconds
        self.prompt_version = prompt_version

    def build_request(self, prompt_input: dict[str, Any]) -> dict[str, Any]:
        return AIReportRequestBuilder.build_request(
            prompt_input,
            prompt_version=self.prompt_version,
        )

    def generate_report(self, prompt_input: dict[str, Any]) -> AIProviderResponse:
        self.build_request(prompt_input)
        raise NotImplementedError("OpenAIProvider is not implemented yet.")
