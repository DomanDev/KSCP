from __future__ import annotations

from collections import Counter
from typing import Any

from app.models.survey import SurveyResponse
from app.utils.privacy import redact_text_pii  # 비식별화 유틸리티 로드


class SanitizedSurveyInputBuilder:
    INPUT_VERSION = "survey_response_ai_input_v1"
    FREE_TEXT_TYPES = {"TEXT", "TEXTAREA"}
    APPROVED_NARRATIVE_KEYS = {
        "diseasePrecaution",
        "unexpectedManual",
        "foodPreference",
        "sleepPatternDetail",
    }
    MAX_NARRATIVE_LENGTH = 1000

    @staticmethod
    def build_input_summary(survey_response: SurveyResponse, patient_name: str | None = None) -> dict[str, Any]:
        answers = survey_response.answers if isinstance(survey_response.answers, dict) else {}
        questions = getattr(survey_response.survey, "questions", None) or []
        questions_by_key = {
            str(question.question_key): question
            for question in questions
            if getattr(question, "question_key", None)
        }
        question_types = Counter(
            question.question_type
            for question in questions
            if getattr(question, "question_type", None)
        )
        (
            structured_facts,
            user_narrative_notes,
            excluded_fields,
        ) = (
            SanitizedSurveyInputBuilder
            ._build_normalized_answers(
                answers,
                questions_by_key,
                patient_name=patient_name,
            )
        )

        return {
            "input_version": SanitizedSurveyInputBuilder.INPUT_VERSION,
            "survey_response_id": str(survey_response.id),
            "survey_id": str(survey_response.survey_id),
            "answer_count": len(answers),
            "answer_keys": sorted(str(key) for key in answers.keys()),
            "question_count": len(questions),
            "question_type_counts": dict(sorted(question_types.items())),
            "normalized_answers": {
                "structured_facts": (structured_facts),
                "user_narrative_notes": (user_narrative_notes),
            },
            "excluded_fields": excluded_fields,
        }

    @staticmethod
    def _build_normalized_answers(
        answers: dict[str, Any],
        questions_by_key: dict[str, Any],
        patient_name: str | None = None,
    ) -> tuple[dict[str, Any], dict[str, Any], list[str]]:
        structured_facts: dict[str, Any] = {}
        user_narrative_notes: dict[str, Any] = {}
        excluded_fields: list[str] = []

        for key, value in answers.items():
            question_key = str(key)
            question = questions_by_key.get(question_key)
            question_type = getattr(question, "question_type", None)

            if question is None:
                excluded_fields.append(question_key)
                continue

            # 1. 서술형 문항 타입이거나, 명시된 APPROVED_NARRATIVE_KEYS인 경우 긴 텍스트 비식별화 처리
            # user_narrative_notes (주관식 필드 전용) 영역으로 분리
            if (
                question_type in SanitizedSurveyInputBuilder.FREE_TEXT_TYPES
                or question_key in SanitizedSurveyInputBuilder.APPROVED_NARRATIVE_KEYS
            ):
                narrative = SanitizedSurveyInputBuilder._sanitize_narrative(
                    value, 
                    patient_name=patient_name
                )
                if narrative is not None:
                    user_narrative_notes[question_key] = narrative
                else:
                    excluded_fields.append(question_key)
            
            # 2. 그 외 정형화된 안전한 데이터 타입 처리
            # structured_facts (정형 데이터 전용) 영역으로 분류
            elif SanitizedSurveyInputBuilder._is_safe_structured_value(value):
                structured_facts[question_key] = value
            else:
                excluded_fields.append(question_key)

        return (
            dict(sorted(structured_facts.items())), 
            dict(sorted(user_narrative_notes.items())), 
            sorted(excluded_fields)
        )
    
    @staticmethod
    def _is_safe_structured_value(value: Any) -> bool:
        if isinstance(value, bool):
            return True
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return True
        if isinstance(value, str):
            # 100자 이하의 짧은 일반 텍스트만 통과 (서술형은 상단 if문에서 걸러짐)
            return len(value) <= 100
        if isinstance(value, list):
            return all(isinstance(item, (str, int, float, bool)) for item in value)
        return False

    @staticmethod
    def _sanitize_narrative(value: Any, patient_name: str | None = None) -> str | None:
        if not isinstance(value, str):
            return None

        # 공백 정리
        cleaned = " ".join(value.split())
        if not cleaned or len(cleaned) > SanitizedSurveyInputBuilder.MAX_NARRATIVE_LENGTH:
            return None
        
        # PII 마스킹 처리 및 환자 성함 실시간 대조 마스킹
        return redact_text_pii(cleaned, patient_name=patient_name)


SurveyResponseAIInputBuilder = SanitizedSurveyInputBuilder
SurveyResponsePromptBuilder = SanitizedSurveyInputBuilder