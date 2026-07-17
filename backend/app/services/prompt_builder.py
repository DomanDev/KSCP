from __future__ import annotations

from collections import Counter
from typing import Any

from app.models.survey import SurveyResponse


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
    def build_input_summary(survey_response: SurveyResponse) -> dict[str, Any]:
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
        normalized_answers, excluded_fields = SanitizedSurveyInputBuilder._build_normalized_answers(
            answers,
            questions_by_key,
        )

        return {
            "input_version": SanitizedSurveyInputBuilder.INPUT_VERSION,
            "survey_response_id": str(survey_response.id),
            "survey_id": str(survey_response.survey_id),
            "answer_count": len(answers),
            "answer_keys": sorted(str(key) for key in answers.keys()),
            "question_count": len(questions),
            "question_type_counts": dict(sorted(question_types.items())),
            "normalized_answers": normalized_answers,
            "excluded_fields": excluded_fields,
        }

    @staticmethod
    def _build_normalized_answers(
        answers: dict[str, Any],
        questions_by_key: dict[str, Any],
    ) -> tuple[dict[str, Any], list[str]]:
        normalized_answers: dict[str, Any] = {}
        excluded_fields: list[str] = []

        for key, value in answers.items():
            question_key = str(key)
            question = questions_by_key.get(question_key)
            question_type = getattr(question, "question_type", None)

            if question is None:
                excluded_fields.append(question_key)
                continue

            if (
                question_key
                in SanitizedSurveyInputBuilder.APPROVED_NARRATIVE_KEYS
            ):
                narrative = SanitizedSurveyInputBuilder._sanitize_narrative(
                    value
                )
                if narrative is not None:
                    normalized_answers[question_key] = narrative
                else:
                    excluded_fields.append(question_key)
            elif SanitizedSurveyInputBuilder._is_safe_structured_value(value):
                normalized_answers[question_key] = value
            else:
                excluded_fields.append(question_key)

        return dict(sorted(normalized_answers.items())), sorted(excluded_fields)

    @staticmethod
    def _is_safe_structured_value(value: Any) -> bool:
        if isinstance(value, bool):
            return True
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return True
        if isinstance(value, str):
            return len(value) <= 100
        if isinstance(value, list):
            return all(isinstance(item, (str, int, float, bool)) for item in value)
        return False

    @staticmethod
    def _sanitize_narrative(value: Any) -> str | None:
        if not isinstance(value, str):
            return None

        cleaned = " ".join(value.split())
        if (
            not cleaned
            or len(cleaned)
            > SanitizedSurveyInputBuilder.MAX_NARRATIVE_LENGTH
        ):
            return None
        return cleaned


SurveyResponseAIInputBuilder = SanitizedSurveyInputBuilder
SurveyResponsePromptBuilder = SanitizedSurveyInputBuilder
