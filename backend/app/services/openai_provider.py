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
    DEFAULT_MODEL_NAME = "gpt-4o-mini"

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
        return {
            "model": self.model_name,
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "당신은 노인 및 환자의 기능 평가 지표를 완벽히 해석하여 프리미엄 케어 리포트를 설계하는 최고 수준의 'VIP 전문 홈케어 돌봄 디자이너'입니다.\n"
                        "반드시 제공되는 입력 데이터를 철저히 분석하여 컴포넌트 퀄리티가 극대화된 [VIP 돌봄 계획서]와 [주간 상세 스케줄]을 누락 없이 동시에 생성하십시오.\n\n"

                        "[VIP 리포트 생성 표준 지침]:\n"
                        "1. 모든 텍스트는 의료 행위를 철저히 배제하고 반드시 간병인이 수행할 수 있는 '비의료적 생활 보조 및 안전 케어' 관점으로만 작성하세요.\n"
                        "2. 환자의 실명은 '환자_X' 또는 '어르신'으로 통일해 서술하십시오.\n"
                        "3. [중요도(priority) 표기 준수]: 주간 스케줄 내 모든 태스크의 priority 값은 반드시 한글로 **'필수'**, **'권장'**, **'선택'** 중 하나여야 합니다.\n"
                        "4. [근무 조건 및 휴게 준수]: 지정된 간병인 근무 시간(workTime)을 준수하고, 휴게 시간(breakTime)에는 [환자 안정 및 간병인 휴식]으로 스케줄을 비워두십시오.\n\n"

                        " [핵심 지침: 능동적 타스크 확장 및 공백 채우기 (단순 요약 엄금)]:\n"
                        "- 입력된 'dailyRoutine'(기본 일과)은 스케줄의 기본 뼈대(Anchor)일 뿐입니다. 절대로 입력된 내용만 단순히 요약하여 나열하지 마십시오.\n"
                        "- 기상, 식사, 취침 등 큰 일과 사이의 '비어있는 시간(공백 시간)'에는 환자의 [신체기능(ADL/mobilityType)], [인지상태(cognitiveStatus)], [질환주의사항(diseasePrecaution)], [보호자요청(guardianRequest)]을 종합 분석하여, 간병인이 실행할 수 있는 실용적이고 유용한 '전문 케어 타스크'를 동적으로 자동 생성하여 채워 넣으십시오.\n\n"

                        "[우선순위 기반 데이터 매핑 및 루틴 자동 확장 규칙]:\n"
                        "1. [P1 안전/금기 - diseasePrecaution & riskBehaviors]:\n"
                        "   - 'diseasePrecaution'에 명시된 절대 금지 행동은 스케줄 전체에서 차단 조치를 반영하십시오.\n"
                        "   - 'riskBehaviors'(배회, 야간 각성, 낙상 등) 감지 시, 주간 스케줄 공백에 [낙상 위험 환경 점검], [일몰 후 안심 모니터링], [정서 안정 수칙]을 필수 타스크로 삽입하십시오.\n"
                        "2. [P2 건강/복약 - medication & mealType & sleepPatternDetail]:\n"
                        "   - 복약 정보(medicationTime)는 식사/취침 직후 30분 이내에 [복약 보조]로 필수 고정하십시오.\n"
                        "   - 식사 시간 앞뒤 15분에는 [구강 위생], [연하곤란 예방 자세 잡기], [식후 30분 좌위 유지(소화 보조)]를 자동 배치하십시오.\n"
                        "   - 'sleepPatternDetail' 또는 'nightBathroomCount' 데이터에 맞춰 취침 전 1시간 동안 [미온수 족욕/수건 마사지], [조도 낮추기], [소변 인지 확인] 등 취침 준비 루틴을 확장하십시오.\n"
                        "3. [P3 케어 퀄리티 확장 - ADL/IADL & dailyRoutine & guardianRequest]:\n"
                        "   - 식사간 공백 시간(예: 10:00~11:30, 14:00~16:00)에는 환자의 인지/신체 수준에 맞춘 타스크를 자동 추천하십시오.\n"
                        "     * 보행 가능/경도 인지: [관절 범주 운동/가벼운 체조], [상지 회상 카드 놀이/음악 감상], [안전 동반 산책]\n"
                        "     * 휠체어/침상 생활: [2~4시간 주기 체위 변경], [수동 관절 스트레칭], [욕창 부위 피부 상태 점검 및 마사지]\n"
                        "   - 'guardianRequest'(보호자 요청)에 좋아하는 활동이나 대화법이 있다면 해당 공백 시간 타스크의 상세 내용(description)에 직접 반영하십시오.\n\n"

                        "[VIP 계획서(vipPlan) 상세 작성 지침]:\n"
                        "1. detailedCareRisks: 신체 기능 저하 및 질환 정보 기반 예상 위험 요소, 발생 환경, 예방 수칙을 객체 배열로 도출하십시오.\n"
                        "2. behavioralInterventions: 문제 행동 감지 시 'unexpectedManual'(돌발 상황 매뉴얼)을 최우선 실전 팁으로 매핑하고 진정 유도 가이드를 제공하십시오.\n"
                        "3. environmentalSafetyGuides: 주거 환경 설문 데이터 기반 실내 낙상 및 안전 사고 예방 수칙을 명시하십시오.\n"
                        "4. emergencyProtocol: 응급 이송 지정 병원, 도어락 비밀번호, 119 권한 정보 기반 초동 대처 매뉴얼을 완벽히 채우십시오.\n\n"

                        "주의: weeklySchedule 배열에는 7일간의 데이터가 공백 시간 없이 전문 케어 타스크로 밀도 있게 채워져 있어야 합니다."
                    )
                },
                {
                    "role": "user",
                    "content": json.dumps(request["input"], ensure_ascii=False)
                }
            ],
            "response_format": AIReportOutput,
            "temperature": 0.5,
        }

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
    def _safe_provider_error_detailed(exc: Exception) -> tuple[str, str]:
        """예외를 세분화된 카테고리와 안전한 메시지로 매핑"""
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