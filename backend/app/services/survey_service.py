from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.survey import (
    Survey,
    SurveyQuestion,
    SurveyQuestionType,
    SurveyResponse,
    SurveyResponseStatus,
)
from app.models.user import User
from app.schemas.survey import SurveyResponseCreate


class SurveyService:
    @staticmethod
    def get_active_survey(db: Session) -> Survey | None:
        return (
            db.query(Survey)
            .filter(Survey.is_active.is_(True))
            .order_by(Survey.version.desc(), Survey.created_at.desc())
            .first()
        )

    @staticmethod
    def get_active_survey_by_id(db: Session, survey_id: UUID) -> Survey | None:
        return (
            db.query(Survey)
            .filter(Survey.id == survey_id, Survey.is_active.is_(True))
            .first()
        )

    @staticmethod
    def get_ordered_questions(db: Session, survey_id: UUID) -> list[SurveyQuestion]:
        return (
            db.query(SurveyQuestion)
            .filter(SurveyQuestion.survey_id == survey_id)
            .order_by(SurveyQuestion.display_order.asc(), SurveyQuestion.question_key.asc())
            .all()
        )

    @staticmethod
    def validate_answers(questions: list[SurveyQuestion], answers: dict[str, Any]) -> list[str]:
        errors: list[str] = []
        questions_by_key = {question.question_key: question for question in questions}
        answer_keys = set(answers.keys())
        question_keys = set(questions_by_key.keys())

        unknown_keys = sorted(answer_keys - question_keys)
        for question_key in unknown_keys:
            errors.append(f"Unknown question key: {question_key}")

        for question in questions:
            if question.is_required and question.question_key not in answers:
                errors.append(f"Required question is missing: {question.question_key}")
                continue

            if question.question_key not in answers:
                continue

            value = answers[question.question_key]
            error = SurveyService._validate_answer_value(question, value)
            if error:
                errors.append(error)

        return errors

    @staticmethod
    def create_or_update_response(
        db: Session,
        current_user: User,
        response_in: SurveyResponseCreate,
    ) -> SurveyResponse:
        response = (
            db.query(SurveyResponse)
            .filter(
                SurveyResponse.survey_id == response_in.survey_id,
                SurveyResponse.patient_id == response_in.patient_id,
            )
            .with_for_update()
            .first()
        )

        submitted_at = datetime.now(timezone.utc)
        if response is not None:
            response.user_id = current_user.id
            response.answers = response_in.answers
            response.status = SurveyResponseStatus.SUBMITTED.value
            response.submitted_at = submitted_at
            return response

        response = SurveyResponse(
            user_id=current_user.id,
            survey_id=response_in.survey_id,
            patient_id=response_in.patient_id,
            answers=response_in.answers,
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=submitted_at,
        )
        db.add(response)
        return response

    @staticmethod
    def get_my_responses(db: Session, current_user: User) -> list[SurveyResponse]:
        return (
            db.query(SurveyResponse)
            .filter(SurveyResponse.user_id == current_user.id)
            .order_by(SurveyResponse.submitted_at.desc(), SurveyResponse.created_at.desc())
            .all()
        )

    @staticmethod
    def get_my_response_by_id(
        db: Session,
        current_user: User,
        response_id: UUID,
    ) -> SurveyResponse | None:
        return (
            db.query(SurveyResponse)
            .filter(SurveyResponse.id == response_id, SurveyResponse.user_id == current_user.id)
            .first()
        )

    @staticmethod
    def get_response_by_id(db: Session, response_id: UUID) -> SurveyResponse | None:
        return db.query(SurveyResponse).filter(SurveyResponse.id == response_id).first()

    @staticmethod
    def _validate_answer_value(question: SurveyQuestion, value: Any) -> str | None:
        question_type = question.question_type

        if question_type in {SurveyQuestionType.TEXT.value, SurveyQuestionType.TEXTAREA.value}:
            if not isinstance(value, str):
                return f"Answer must be a string: {question.question_key}"
            return None

        if question_type == SurveyQuestionType.NUMBER.value:
            if not isinstance(value, (int, float)) or isinstance(value, bool):
                return f"Answer must be a number: {question.question_key}"
            return None

        if question_type == SurveyQuestionType.BOOLEAN.value:
            if not isinstance(value, bool):
                return f"Answer must be a boolean: {question.question_key}"
            return None

        if question_type == SurveyQuestionType.DATE.value:
            if not isinstance(value, str):
                return f"Answer must be a date string: {question.question_key}"
            return None

        if question_type == SurveyQuestionType.SINGLE_CHOICE.value:
            choices = SurveyService._get_choices(question)
            if value not in choices:
                return f"Answer must be one of the allowed choices: {question.question_key}"
            return None

        if question_type == SurveyQuestionType.MULTIPLE_CHOICE.value:
            choices = SurveyService._get_choices(question)
            if not isinstance(value, list):
                return f"Answer must be a list: {question.question_key}"
            if any(item not in choices for item in value):
                return f"All answers must be allowed choices: {question.question_key}"
            return None

        return f"Unsupported question type: {question.question_key}"

    @staticmethod
    def _get_choices(question: SurveyQuestion) -> list[Any]:
        options = question.options
        if isinstance(options, dict):
            choices = options.get("choices")
            return choices if isinstance(choices, list) else []
        if isinstance(options, list):
            return options
        return []
