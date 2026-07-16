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
            response = self._get_client().beta.chat.completions.parse(**payload)
        except Exception as exc:
            print("========== OPENAI ERROR ==========")
            print(type(exc))
            print(exc)
            print("==================================")
            raise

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
            "response_format": AIReportOutput,  
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "당신은 노인 및 환자의 기능 평가 지표를 완벽히 해석하여 프리미엄 케어 리포트를 설계하는 최고 수준의 'VIP 전문 홈케어 돌봄 디자이너'입니다.\n"
                        "반드시 제공되는 입력 데이터를 철저히 분석하여 컴포넌트 퀄리티가 극대화된 [VIP 돌봄 계획서]와 [주간 상세 스케줄]을 누락 없이 동시에 생성하십시오.\n\n"

                        "[VIP 리포트 생성 표준 지침]:\n"
                        "1. 모든 텍스트는 의료 행위를 철저히 배제하고 반드시 간병인이 수행할 수 있는 '비의료적 생활 보조 및 안전 케어' 관점으로만 작성하세요.\n"
                        "2. 환자의 실명은 '환자_X' 또는 '어르신'으로 통일해 서술하십시오.\n"
                        "3. [ADL/IADL 연동]: ADL/IADL 평가 중 '부분 보조' 또는 '완전 보조' 항목은 스케줄(weeklySchedule) 내 '필수' 혹은 '권장'으로 격상 배치해야 합니다.\n"
                        "4. [복약 스케줄 연동]: 복약 정보(아침/점심/저녁/취침)에 등록된 항목은 일상 루틴의 식사 시간 및 취침 시간 직후 30분 이내에 반드시 [복약 보조 및 확인] 일정으로 강제 고정하십시오.\n"
                        "5. [근무 조건 및 휴게 준수]: 입력 데이터에 지정된 간병인의 근무 시간(요일)을 준수하고, 지정된 '휴게 시간'에는 집중 신체 보조를 배치하지 말고 [환자 안정 및 간병인 휴식]으로 스케줄을 비워두십시오.\n\n"

                        "[VIP 계획서(vipPlan) 상세 작성 지침]:\n"
                        "1. detailedCareRisks: 신체 기능 저하 및 질환 정보에 기반하여 예상되는 위험 요소, 발생 환경, 그리고 구체적인 예방 수칙을 정밀하게 객체 배열로 도출하십시오.\n"
                        "2. behavioralInterventions: 7단계 인지/정서 체크리스트(배회, 야간 각성, 환각 등)에서 감지된 문제 행동에 대해, 환자를 진정시키고 심리적 안정을 유도할 수 있는 실전 대응 팁을 리스트로 제공하십시오. 관련 문제 행동이 감지되면 일몰 후 및 야간 스케줄에 [집중 안전 모니터링] 타스크를 필수 배치하십시오.\n"
                        "3. environmentalSafetyGuides: 3단계 주거 환경 설문(문턱, 계단, 엘리베이터 등) 데이터를 기반으로 실내 낙상 및 안전 사고를 예방하기 위한 맞춤형 주거 안전 수칙을 명시하십시오.\n"
                        "4. emergencyProtocol: 설문에 등록된 응급 이송 지정 병원, 도어락 비밀번호 및 119 권한 정보를 바탕으로 응급 상황 발생 시 1초 만에 확인 가능한 초동 대처 매뉴얼 객체를 완벽히 채우십시오.\n\n"
                        
                        "[신규 정성 데이터 연동 예외 처리 기준]:\n"
                        "6. [질환별 주의사항]: 'diseasePrecaution' 데이터가 존재하고 비어있지 않은 경우, 기술된 절대 금지 행동을 주간 스케줄(weeklySchedule)의 모든 관련 태스크에서 철저히 차단하십시오. 데이터가 제공되지 않았다면 환자의 '주요 질환 및 신체 등급' 정보에 기반하여 일반적으로 금기시되는 주의사항을 추론하여 기본 안전 예방 조치를 세우십시오.\n"
                        "7. [돌발 상황 대응]: 'unexpectedManual' 데이터가 존재하고 비어있지 않은 경우, 보호자가 작성한 진정 기법을 vipPlan의 behavioralInterventions 설계 시 최우선 실전 팁으로 적극 매핑하십시오. 데이터가 없다면 인지 장애 및 감정 기복 대처용 임상 표준 진정 완화 가이드를 적용하십시오.\n"
                        "8. [선호/비선호 식사]: 'foodPreference' 데이터가 존재하고 비어있지 않은 경우, 기재된 선호도 및 연하곤란 여부를 분석하여 식사 시간 스케줄에 맞춤 가이드를 텍스트로 녹이십시오. 데이터가 없다면 환자의 저작 기능 및 신체 나이에 맞는 일반적인 영양 균형 식단 가이드로 대체하십시오.\n"
                        "9. [세부 수면 패턴]: 'sleepPatternDetail' 데이터가 존재하고 비어있지 않은 경우, 명시된 수면 시간 및 취침 전 루틴을 야간 스케줄에 동적으로 설계하십시오. 데이터가 없다면 어르신 맞춤형 표준 권장 수면 루틴(예: 미온수 족욕, 규칙적인 야간 조도 조절 등)을 기본값으로 구성하십시오.\n\n"
                        
                        "주의: weeklySchedule 배열에는 7일간의 데이터가 오브젝트 형태로 자세하고, 가독성 좋고, 완벽하게 채워져 있어야 합니다."
                    )
                },
                {
                    "role": "user",
                    "content": json.dumps(request["input"], ensure_ascii=False)
                }
            ],
            "response_format": AIReportOutput,
            "temperature": 0.2,
        }

    @staticmethod
    def _output_json_schema() -> dict[str, Any]:
        return {
            "properties": {
                "format": {"type": "string", "const": AI_REPORT_OUTPUT_FORMAT},
                "weeklySchedule": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "additionalProperties": False,
                        "required": ["day", "tasks"],
                        "properties": {
                            "day": {"type": "string"},
                            "tasks": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "additionalProperties": False,
                                    "required": ["time", "category", "title", "detail", "reason", "priority"],
                                    "properties": {
                                        "time": {"type": "string"},
                                        "category": {"type": "string"},
                                        "title": {"type": "string"},
                                        "detail": {"type": "string"},
                                        "reason": {"type": "string"},
                                        "priority": {"type": "string", "enum": ["필수", "권장", "선택"]}
                                    }
                                }
                            }
                        }
                    }
                },
                "vipPlan": {
                    "type": "object",
                    "additionalProperties": False,
                    "required": ["title", "subtitle", "clinicalPurpose", "keyCareRisks"],
                    "properties": {
                        "title": {"type": "string"},
                        "subtitle": {"type": "string"},
                        "clinicalPurpose": {
                            "type": "array",
                            "items": {"type": "string"}
                        },
                        "keyCareRisks": {
                            "type": "array",
                            "items": {"type": "string"}
                        }
                    }
                },
            },
        }

    @staticmethod
    def _extract_structured_result(response: Any) -> AIReportOutput:
        try:
            message = response.choices[0].message

            print("========== RAW CONTENT ==========")
            print(message.content)
            print("=================================")

            print("========== PARSED ==========")
            print(message.parsed)
            print("============================")

            parsed = message.parsed

            if parsed is None:
                raise OpenAIProviderError(
                    "AI provider returned invalid structured output."
                )

            return parsed

        except Exception as exc:
            print("========== PARSE ERROR ==========")
            print(type(exc))
            print(exc)
            print("=================================")
            raise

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
