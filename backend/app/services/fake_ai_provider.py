from __future__ import annotations

from typing import Any

from app.schemas.ai_report import (
    AI_REPORT_OUTPUT_FORMAT,
    AIReportOutput,
)
from app.services.ai_provider import AIProviderResponse


DAYS = [
    "월요일",
    "화요일",
    "수요일",
    "목요일",
    "금요일",
    "토요일",
    "일요일",
]

# WeeklySchedule 스키마의 필드명(영문 요일)과 매핑
DAY_FIELD_MAP = {
    "월요일": "monday",
    "화요일": "tuesday",
    "수요일": "wednesday",
    "목요일": "thursday",
    "금요일": "friday",
    "토요일": "saturday",
    "일요일": "sunday",
}


class DevelopmentFakeAIProvider:
    """
    개발 환경에서 전체 AI 케어 스케줄 흐름을 확인하기 위한 Provider입니다.

    외부 AI API를 호출하지 않고 항상 동일한 형식의 유효한 결과를 반환합니다.
    실제 서비스용 AI Provider로 사용하면 안 됩니다.
    """

    provider_name = "fake"

    def __init__(
        self,
        model_name: str | None = None,
    ) -> None:
        self.model_name = model_name or "dev-static-v1"

    def generate_report(
        self,
        prompt_input: dict[str, Any],
    ) -> AIProviderResponse:
        def build_day_schedule(day: str) -> dict[str, Any]:
            return {
                "day": day,
                "tasks": [
                    {
                        "time": "08:00–09:00",
                        "category": "식사 · 영양",
                        "title": "아침 식사 및 복약 보조",
                        "detail": (
                            "환자의 식사 상태를 확인하고 "
                            "등록된 복약 계획에 따라 복약을 보조합니다."
                        ),
                        "reason": (
                            "규칙적인 식사와 복약 여부를 확인해 "
                            "건강 상태 변화를 예방합니다."
                        ),
                        "priority": "필수",
                    },
                    {
                        "time": "10:00–11:00",
                        "category": "신체 활동",
                        "title": "가벼운 보행 및 신체 활동",
                        "detail": (
                            "환자의 이동 능력을 확인한 뒤 "
                            "안전한 범위에서 실내 보행을 돕습니다."
                        ),
                        "reason": (
                            "근력 저하와 관절 경직을 예방하고 "
                            "일상생활 수행 능력을 유지합니다."
                        ),
                        "priority": "권장",
                    },
                    {
                        "time": "14:00–15:00",
                        "category": "인지 · 정서",
                        "title": "대화 및 인지 활동",
                        "detail": (
                            "간단한 대화, 날짜 확인, 사진 보기 등의 "
                            "인지 활동을 진행합니다."
                        ),
                        "reason": (
                            "정서적 안정과 인지 기능 유지를 돕기 위한 "
                            "활동입니다."
                        ),
                        "priority": "권장",
                    },
                    {
                        "time": "18:00–19:00",
                        "category": "생활 관리",
                        "title": "저녁 식사 및 상태 확인",
                        "detail": (
                            "저녁 식사를 보조하고 통증, 피로, 식사량 등 "
                            "환자의 당일 상태를 확인합니다."
                        ),
                        "reason": (
                            "하루 동안 발생한 특이사항을 확인하고 "
                            "보호자에게 전달하기 위함입니다."
                        ),
                        "priority": "필수",
                    },
                ],
            }

        # weeklySchedule은 이제 월~일 필드를 가진 객체(WeeklySchedule)이므로
        # 배열이 아니라 {"monday": {...}, "tuesday": {...}, ...} 형태로 구성한다.
        weekly_schedule = {
            DAY_FIELD_MAP[day]: build_day_schedule(day) for day in DAYS
        }

        result = AIReportOutput.model_validate(
            {
                "format": AI_REPORT_OUTPUT_FORMAT,
                "weeklySchedule": weekly_schedule,
                "vipPlan": {
                    "title": "Premium Home Caregiver Guide & Plan",
                    "subtitle": "테스트용 환자 맞춤 돌봄 계획서",
                    "clinicalPurpose": [
                        "규칙적인 식사와 복약 여부 확인",
                        "안전한 이동 및 낙상 위험 예방",
                        "인지 기능과 정서적 안정 지원",
                    ],
                    "detailedCareRisks": [
                        {
                            "risk_factor": "낙상 위험",
                            "trigger_condition": (
                                "이동 시 균형을 잃거나 "
                                "주변 장애물이 있는 경우"
                            ),
                            "prevention_guide": (
                                "이동 전 주변 장애물을 제거하고 "
                                "필요할 경우 가까이에서 보조합니다."
                            ),
                        },
                        {
                            "risk_factor": "복약 누락",
                            "trigger_condition": (
                                "복약 시간과 복용 여부를 "
                                "정확히 확인하지 못한 경우"
                            ),
                            "prevention_guide": (
                                "복약 기록을 확인하고 중복 복용이나 "
                                "복약 누락이 없도록 기록합니다."
                            ),
                        },
                    ],
                    "behavioralInterventions": [
                        "환자가 불안해할 때는 낮은 목소리로 천천히 설명합니다.",
                        "행동을 강요하지 않고 선택 가능한 방법을 제시합니다.",
                        "인지 혼란이 있을 때 날짜와 장소를 반복해서 안내합니다.",
                    ],
                    "environmentalSafetyGuides": [
                        "주요 이동 경로에 있는 장애물을 제거합니다.",
                        "욕실과 침대 주변의 미끄럼 위험을 확인합니다.",
                        "야간 이동 시 조명을 충분히 확보합니다.",
                    ],
                    "emergencyProtocol": {
                        "designated_hospital": (
                            "환자 정보에 등록된 응급 병원과 "
                            "연락처를 확인합니다."
                        ),
                        "first_action": (
                            "의식과 호흡 상태를 확인하고 필요한 경우 "
                            "119와 보호자에게 즉시 연락합니다."
                        ),
                        "crucial_info": (
                            "환자의 진단, 알레르기, 복약 정보와 "
                            "보호자 연락처를 확인합니다."
                        ),
                    },
                },
            }
        )

        return AIProviderResponse(
            result=result,
            token_usage={
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "total_tokens": 0,
            },
        )