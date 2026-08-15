from __future__ import annotations

import json
import logging
from typing import Any

from pydantic import ValidationError

from app.schemas.ai_report import AI_REPORT_OUTPUT_FORMAT, AIReportOutput
from app.services.ai_provider import AIProviderResponse
from app.services.ai_request_builder import AIReportRequestBuilder
from app.utils.prompt_loader import load_prompt_by_types
logger = logging.getLogger(__name__)


class OpenAIProviderConfigurationError(ValueError):
    pass


class OpenAIProviderError(RuntimeError):
    pass


class OpenAIProvider:
    """OpenAI provider boundary for structured AI report generation."""

    provider_name = "openai"
    DEFAULT_MODEL_NAME = "gpt-4o"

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

    def build_request(self, prompt_input: dict[str, Any]) -> dict[str, Any]:
        return AIReportRequestBuilder.build_request(
            prompt_input,
            prompt_version=self.prompt_version,
        )

    def generate_report(self, prompt_input: dict[str, Any]) -> AIProviderResponse:
        request = self.build_request(prompt_input)
        payload = self._build_openai_payload(request)

        try:
            response = self._get_client().beta.chat.completions.parse(**payload)
            
            # 콘텐츠 필터링 또는 모델 거부 응답 체크
            choice = response.choices[0] if response.choices else None
            if choice and getattr(choice, "finish_reason", None) == "content_filter":
                logger.error("AI provider response blocked by content filter [CONTENT_FILTER].")
                raise OpenAIProviderError("CONTENT_FILTER: AI provider response blocked by content filter.")
            
            result = self._extract_structured_result(response)
            
        except OpenAIProviderError:
            raise
        except Exception as exc:
            logger.exception("RAW EXCEPTION CAPTURED (debug)")
            safe_message, failure_category = self._safe_provider_error_detailed(exc)
            logger.error("AI request failed [%s]: %s", failure_category, safe_message)
            raise OpenAIProviderError(safe_message) from None

        token_usage = self._extract_token_usage(response)
        return AIProviderResponse(result=result, token_usage=token_usage)

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client

        try:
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
        prompt_input = request.get("input", request)
        
        # 1. 입력 데이터에서 schedule_type_ids 추출
        schedule_type_ids = prompt_input.get("schedule_type_ids", [])
        
        # 2. 유형에 맞는 프롬프트 파일 내용 로드
        system_prompt_content = load_prompt_by_types(schedule_type_ids)

        payload = {
            "model": self.model_name,
            "messages": [
                {
                    "role": "system",
                    "content": system_prompt_content
                },
                {
                    "role": "user",
                    "content": json.dumps(prompt_input, ensure_ascii=False)
                }
            ],
            "response_format": AIReportOutput,
            "temperature": 0.5,
        }

        return payload

    @staticmethod
    def _extract_structured_result(response: Any) -> AIReportOutput:
        try:
            choice = response.choices[0] if response.choices else None
            if not choice or not choice.message:
                logger.error("AI provider returned empty choices or message [SCHEMA_MISSING].")
                raise OpenAIProviderError("SCHEMA_MISSING: AI provider response structure is missing.")
            
            parsed = choice.message.parsed
        except OpenAIProviderError:
            raise
        except Exception as exc:
            logger.error("SDK parsing failed during structured extraction [SDK_PARSING]: %s", exc)
            raise OpenAIProviderError("SDK_PARSING: Failed to parse structured output.") from None

        if parsed is None:
            logger.error("AI provider returned null parsed content [SCHEMA_VALIDATION_FAIL].")
            raise OpenAIProviderError("SCHEMA_VALIDATION_FAIL: Parsed result is null.")

        try:
            return AIReportOutput.model_validate(parsed)
        except ValidationError as ve:
            logger.error("Schema validation failed against Pydantic model [SCHEMA_VALIDATION_FAIL]: %s", ve)
            raise OpenAIProviderError("SCHEMA_VALIDATION_FAIL: Output does not match required schema.") from None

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
    def _safe_provider_error_detailed(exc: Exception) -> tuple[str, str]:
        """예외를 세분화된 카테고리와 안전한 메시지로 매핑함"""
        exc_name = exc.__class__.__name__.lower()
        status_code = getattr(exc, "status_code", None)
        message_str = str(exc).lower()

        if "content_filter" in message_str:
            return "AI provider response blocked by content filter.", "CONTENT_FILTER"
        if "refused" in message_str:
            return "AI provider refused the request.", "REFUSED"
        if "authentication" in exc_name or status_code == 401:
            return "AI provider authentication failed.", "AUTHENTICATION"
        if "permission" in exc_name or status_code == 403:
            return "AI provider permission denied.", "PERMISSION_DENIED"
        if "ratelimit" in exc_name or "rate_limit" in exc_name or status_code == 429:
            return "AI provider rate limit exceeded.", "RATE_LIMIT"
        if "timeout" in exc_name or status_code == 408:
            return "AI provider request timed out.", "TIMEOUT"
        if "connection" in exc_name:
            return "AI provider connection failed.", "PROVIDER_UNAVAILABLE"
        if isinstance(status_code, int) and status_code >= 500:
            return "AI provider internal server error.", "5XX_SERVER_ERROR"
        if "badrequest" in exc_name or "bad_request" in exc_name or status_code == 400:
            return "AI provider rejected request.", "INVALID_REQUEST"

        return "AI provider request failed.", "UNKNOWN_ERROR"