from __future__ import annotations

import json
import re
from typing import Any

from pydantic import ValidationError

from app.schemas.ai_report import AI_REPORT_OUTPUT_FORMAT, AIReportOutput
from app.services.ai_provider import AIProviderResponse
from app.services.ai_request_builder import AIReportRequestBuilder


class OpenAIProviderConfigurationError(ValueError):
    pass


class OpenAIProviderError(RuntimeError):
    pass


class OpenAIProvider:
    """OpenAI provider boundary for structured AI report generation."""

    provider_name = "openai"
    DEFAULT_MODEL_NAME = "gpt-4.1-mini"

    def __init__(
        self,
        *,
        api_key: str | None = None,
        model_name: str | None = None,
        timeout_seconds: int = 180,
        prompt_version: str = "care_report_v1",
        client: Any | None = None,
    ) -> None:
        self._api_key = self._validate_api_key(api_key)
        self.model_name = model_name or self.DEFAULT_MODEL_NAME
        self.timeout_seconds = timeout_seconds
        self.prompt_version = prompt_version
        self._client = client

    def build_request(self, prompt_input: dict[str, Any]) -> dict[str, Any]:
        return AIReportRequestBuilder.build_request(
            prompt_input,
            prompt_version=self.prompt_version,
        )

    def generate_report(self, prompt_input: dict[str, Any]) -> AIProviderResponse:
        request = self.build_request(prompt_input)
        payload = self._build_openai_payload(request)

        try:
            response = self._get_client().responses.create(**payload)
        except Exception as exc:
            raise OpenAIProviderError(self._safe_provider_error(exc)) from None

        result = self._extract_structured_result(response)
        token_usage = self._extract_token_usage(response)
        return AIProviderResponse(result=result, token_usage=token_usage)

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client

        try:
            # import/instantiation을 provider 내부로 늦춰 placeholder mode startup을 안전하게 유지한다.
            from openai import OpenAI
        except Exception as exc:
            raise OpenAIProviderConfigurationError(
                "OpenAI SDK is not available."
            ) from exc

        self._client = OpenAI(
            api_key=self._api_key,
            timeout=self.timeout_seconds,
            max_retries=0,
        )
        return self._client

    def _build_openai_payload(self, request: dict[str, Any]) -> dict[str, Any]:
        # OpenAI-specific payload는 provider boundary 밖으로 노출하지 않는다.
        return {
            "model": self.model_name,
            "instructions": (
                "Generate a structured care report from the sanitized input. "
                "Return only JSON matching the required schema. "
                "Do not include diagnosis, emergency triage, or personal identifiers "
                "that were not provided in the sanitized input."
            ),
            "input": json.dumps(request, ensure_ascii=False),
            "text": {
                "format": {
                    "type": "json_schema",
                    "name": "structured_care_report_v1",
                    "schema": self._output_json_schema(),
                    "strict": True,
                }
            },
            "temperature": 0.2,
        }

    @staticmethod
    def _output_json_schema() -> dict[str, Any]:
        return {
            "type": "object",
            "additionalProperties": False,
            "required": [
                "format",
                "summary",
                "risk_level",
                "care_needs",
                "recommendations",
                "next_steps",
                "disclaimer",
            ],
            "properties": {
                "format": {"type": "string", "const": AI_REPORT_OUTPUT_FORMAT},
                "summary": {"type": "string"},
                "risk_level": {
                    "type": "string",
                    "enum": ["low", "medium", "high", "unknown"],
                },
                "care_needs": {"type": "object"},
                "recommendations": {
                    "type": "array",
                    "items": {"type": "string"},
                },
                "next_steps": {
                    "type": "array",
                    "items": {"type": "string"},
                },
                "disclaimer": {"type": "string"},
            },
        }

    @staticmethod
    def _extract_structured_result(response: Any) -> AIReportOutput:
        raw_output = getattr(response, "output_text", None)
        if raw_output is None and isinstance(response, dict):
            raw_output = response.get("output_text")

        try:
            parsed = json.loads(raw_output) if isinstance(raw_output, str) else raw_output
            return AIReportOutput.model_validate(parsed)
        except (TypeError, ValueError, ValidationError):
            raise OpenAIProviderError(
                "AI provider returned invalid structured output."
            ) from None

    @staticmethod
    def _extract_token_usage(response: Any) -> dict[str, int] | None:
        usage = getattr(response, "usage", None)
        if usage is None and isinstance(response, dict):
            usage = response.get("usage")
        if usage is None:
            return None

        def read_field(name: str) -> int | None:
            if isinstance(usage, dict):
                value = usage.get(name)
            else:
                value = getattr(usage, name, None)
            return value if isinstance(value, int) and value >= 0 else None

        token_usage = {}
        prompt_tokens = read_field("prompt_tokens") or read_field("input_tokens")
        completion_tokens = read_field("completion_tokens") or read_field("output_tokens")
        total_tokens = read_field("total_tokens")

        if prompt_tokens is not None:
            token_usage["prompt_tokens"] = prompt_tokens
        if completion_tokens is not None:
            token_usage["completion_tokens"] = completion_tokens
        if total_tokens is not None:
            token_usage["total_tokens"] = total_tokens
        return token_usage or None

    @staticmethod
    def _validate_api_key(api_key: str | None) -> str:
        cleaned = str(api_key or "").strip()
        lowered = cleaned.lower()
        if (
            not cleaned
            or lowered.startswith("replace-")
            or "placeholder" in lowered
            or "change-me" in lowered
        ):
            raise OpenAIProviderConfigurationError(
                "OpenAI API key is required when AI_PROVIDER=openai."
            )
        return cleaned

    @staticmethod
    def _safe_provider_error(exc: Exception) -> str:
        # OpenAI SDK 예외 원문에는 key/request/response가 섞일 수 있어 안전한 분류만 반환한다.
        exc_name = exc.__class__.__name__.lower()
        status_code = getattr(exc, "status_code", None)

        if "authentication" in exc_name or status_code == 401:
            return "AI provider authentication failed."
        if "permission" in exc_name or status_code == 403:
            return "AI provider permission denied."
        if "ratelimit" in exc_name or "rate_limit" in exc_name or status_code == 429:
            return "AI provider rate limit exceeded."
        if "timeout" in exc_name:
            return "AI provider request timed out."
        if "connection" in exc_name:
            return "AI provider connection failed."
        if "badrequest" in exc_name or "bad_request" in exc_name or status_code == 400:
            return "AI provider rejected request."
        if isinstance(status_code, int) and status_code >= 400:
            return "AI provider request failed."

        message = " ".join(str(exc or "").split())
        redacted = re.sub(r"sk-[A-Za-z0-9_-]+", "[redacted-api-key]", message)
        if "invalid structured output" in redacted.lower():
            return "AI provider returned invalid structured output."
        return "AI provider request failed."
