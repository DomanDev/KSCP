from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol

from app.schemas.ai_report import AIReportOutput, AIProviderTokenUsage


@dataclass(frozen=True)
class AIProviderResponse:
    result: AIReportOutput | dict[str, Any]
    token_usage: dict[str, Any] | None = None

    def result_dict(self) -> dict[str, Any]:
        if isinstance(self.result, AIReportOutput):
            return self.result.model_dump(mode="json")
        return AIReportOutput.model_validate(self.result).model_dump(mode="json")

    def token_usage_dict(self) -> dict[str, Any] | None:
        if self.token_usage is None:
            return None
        return AIProviderTokenUsage.model_validate(self.token_usage).model_dump(
            mode="json",
            exclude_none=True,
        )


class AIProvider(Protocol):
    provider_name: str
    model_name: str | None

    def generate_report(self, prompt_input: dict[str, Any]) -> AIProviderResponse:
        """Generate a structured AI report from sanitized prompt input."""


class PlaceholderAIProvider:
    def __init__(self, model_name: str | None = None) -> None:
        self.provider_name = "placeholder"
        self.model_name = model_name

    def generate_report(self, prompt_input: dict[str, Any]) -> AIProviderResponse:
        # default 개발/test provider는 외부 AI 호출을 하지 않는다.
        raise NotImplementedError("AI generation provider is not implemented yet.")


class DisabledAIProvider:
    def __init__(self, provider_name: str, model_name: str | None = None) -> None:
        self.provider_name = provider_name
        self.model_name = model_name

    def generate_report(self, prompt_input: dict[str, Any]) -> AIProviderResponse:
        raise NotImplementedError(f"{self.provider_name} provider is not implemented yet.")
