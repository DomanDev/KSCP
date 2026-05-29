from types import SimpleNamespace

from app.models.survey import SurveyQuestionType
from app.services.survey_service import SurveyService


def question(
    question_key: str,
    question_type: SurveyQuestionType,
    *,
    options=None,
    is_required: bool = True,
):
    return SimpleNamespace(
        question_key=question_key,
        question_type=question_type.value,
        options=options,
        is_required=is_required,
    )


def test_validate_answers_accepts_valid_mvp_answers() -> None:
    questions = [
        question("notes", SurveyQuestionType.TEXTAREA, is_required=False),
        question("score", SurveyQuestionType.NUMBER),
        question("needs_support", SurveyQuestionType.BOOLEAN),
        question("level", SurveyQuestionType.SINGLE_CHOICE, options={"choices": ["low", "high"]}),
        question("reasons", SurveyQuestionType.MULTIPLE_CHOICE, options={"choices": ["a", "b"]}),
        question("date", SurveyQuestionType.DATE),
    ]
    answers = {
        "notes": "No urgent issue.",
        "score": 3.5,
        "needs_support": True,
        "level": "low",
        "reasons": ["a", "b"],
        "date": "2026-05-29",
    }

    assert SurveyService.validate_answers(questions, answers) == []


def test_validate_answers_rejects_missing_unknown_and_bad_type() -> None:
    questions = [
        question("required_text", SurveyQuestionType.TEXT),
        question("choice", SurveyQuestionType.SINGLE_CHOICE, options={"choices": ["yes", "no"]}),
    ]
    answers = {
        "choice": "maybe",
        "unknown": "value",
    }

    errors = SurveyService.validate_answers(questions, answers)

    assert "Required question is missing: required_text" in errors
    assert "Unknown question key: unknown" in errors
    assert "Answer must be one of the allowed choices: choice" in errors
