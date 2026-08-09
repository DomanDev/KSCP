from __future__ import annotations

import json
import logging
from typing import Any

from pydantic import ValidationError

from app.schemas.ai_report import AI_REPORT_OUTPUT_FORMAT, AIReportOutput
from app.services.ai_provider import AIProviderResponse
from app.services.ai_request_builder import AIReportRequestBuilder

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
        
        payload = {
            "model": self.model_name,
            "messages": [
                {
                    "role": "system",
"content": (
            "당신은 전문 홈케어 코디네이터입니다. 제공된 데이터를 분석하여 요건에 맞는 돌봄 리포트 JSON을 생성하십시오.\n\n"
            "필수 준수 규칙:\n"
            "1. 모든 내용은 비의료적 생활 보조 및 안전 케어로 작성하고, 호칭은 '어르신'으로 통일합니다.\n"
            "2. weeklySchedule은 월요일부터 일요일까지 **정확히 7일간의 요일별 스케줄 배열**로 구성되어야 합니다.\n"
            "3. **각 요일별 스케줄은 아침 기상부터 밤 취침까지 하루 일과가 공백 없이 촘촘하게 이어지도록 최소 8~9개 이상의 상세 타스크로 풍성하게 구성하십시오.**(취침까지 1시간 이상의 공백이 없도록 구성하십시오.)\n"
            "4. **각 요일별 tasks 배열 내의 항목들은 반드시 시간순(오름차순)으로 완벽하게 정렬되어야 합니다.** (시간이 뒤죽박죽 섞이지 않도록 구성하십시오.)\n"
            "5. 스케줄 내 모든 TaskItem의 priority 값은 반드시 '필수', '권장', '선택' 중 하나여야 합니다.\n"
            "6. vipPlan 내의 detailedCareRisks는 risk_factor, trigger_condition, prevention_guide 필드를 가진 객체 리스트로 작성하십시오.\n"
            "7. emergencyProtocol은 designated_hospital, first_action, crucial_info 필드를 빠짐없이 채워 넣으십시오.\n"


                    )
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