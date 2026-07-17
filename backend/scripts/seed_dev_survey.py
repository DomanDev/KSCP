from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import SessionLocal
from app.models.survey import (
    Survey,
    SurveyQuestion,
    SurveyQuestionType,
)


SURVEY_TITLE = "환자 케어 정보 설문"
SURVEY_DESCRIPTION = (
    "환자의 건강 상태, 일상생활 수행 능력, 복약 정보와 "
    "희망 돌봄 조건을 확인하기 위한 개발용 설문입니다."
)
SURVEY_VERSION = 1


QUESTION_DEFINITIONS: list[dict[str, Any]] = [
    {
        "question_key": "diagnosis",
        "question_text": "환자의 주요 진단 또는 질환을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "diseasePrecaution",
        "question_text": "질환별 주의사항 또는 금지 행동을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "allergy",
        "question_text": "환자의 알레르기 정보를 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "cognitiveStatus",
        "question_text": "환자의 인지 상태를 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": True,
    },
    {
        "question_key": "consciousness",
        "question_text": "환자의 의식 수준을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": True,
    },
    {
        "question_key": "mobilityType",
        "question_text": "환자의 이동 유형을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": True,
    },
    {
        "question_key": "mealType",
        "question_text": "환자의 식이 유형을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": True,
    },
    {
        "question_key": "foodPreference",
        "question_text": "선호·비선호 음식과 식사 형태를 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "adl",
        "question_text": "환자의 일상생활 수행 능력 ADL 정보를 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": True,
    },
    {
        "question_key": "iadl",
        "question_text": "환자의 도구적 일상생활 수행 능력 IADL 정보를 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": True,
    },
    {
        "question_key": "medicationName",
        "question_text": "현재 복용 중인 약을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "medicationDose",
        "question_text": "복용량을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": False,
    },
    {
        "question_key": "medicationTime",
        "question_text": "복약 시간을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "medicationNote",
        "question_text": "복약 관련 주의사항을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "dailyRoutine",
        "question_text": "환자의 평소 하루 일과를 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "sleepPatternDetail",
        "question_text": "세부 수면 패턴과 취침 전 루틴을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "riskBehaviors",
        "question_text": "관찰이 필요한 위험 행동을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "unexpectedManual",
        "question_text": "돌발 상황 발생 시 대응 방법을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "emergencyHospital",
        "question_text": "응급 상황 시 방문할 병원 정보를 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": False,
    },
    {
        "question_key": "workType",
        "question_text": "희망하는 간병 근무 형태를 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": True,
    },
    {
        "question_key": "workDays",
        "question_text": "희망하는 간병 요일을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "workTime",
        "question_text": "희망하는 간병 시간을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": False,
    },
    {
        "question_key": "breakTime",
        "question_text": "간병인 휴게시간 관련 요청사항을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXT.value,
        "is_required": False,
    },
    {
        "question_key": "guardianRequest",
        "question_text": "간병인에게 전달할 보호자 요청사항을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
    {
        "question_key": "specialNote",
        "question_text": "그 밖의 특이사항을 입력해 주세요.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "is_required": False,
    },
]


def get_or_create_survey(db: Session) -> Survey:
    survey = (
        db.query(Survey)
        .filter(
            Survey.title == SURVEY_TITLE,
            Survey.version == SURVEY_VERSION,
        )
        .first()
    )

    if survey is None:
        survey = Survey(
            title=SURVEY_TITLE,
            description=SURVEY_DESCRIPTION,
            version=SURVEY_VERSION,
            is_active=True,
        )
        db.add(survey)
        db.flush()
    else:
        survey.description = SURVEY_DESCRIPTION
        survey.is_active = True

    return survey


def deactivate_other_surveys(
    db: Session,
    active_survey: Survey,
) -> None:
    (
        db.query(Survey)
        .filter(
            Survey.id != active_survey.id,
            Survey.is_active.is_(True),
        )
        .update(
            {Survey.is_active: False},
            synchronize_session=False,
        )
    )


def seed_questions(
    db: Session,
    survey: Survey,
) -> None:
    existing_questions = {
        question.question_key: question
        for question in (
            db.query(SurveyQuestion)
            .filter(SurveyQuestion.survey_id == survey.id)
            .all()
        )
    }

    current_question_keys: set[str] = set()

    for display_order, definition in enumerate(
        QUESTION_DEFINITIONS,
        start=1,
    ):
        question_key = definition["question_key"]
        current_question_keys.add(question_key)

        question = existing_questions.get(question_key)

        if question is None:
            question = SurveyQuestion(
                survey_id=survey.id,
                question_key=question_key,
                question_text=definition["question_text"],
                question_type=definition["question_type"],
                options=None,
                is_required=definition["is_required"],
                display_order=display_order,
            )
            db.add(question)
            continue

        question.question_text = definition["question_text"]
        question.question_type = definition["question_type"]
        question.options = None
        question.is_required = definition["is_required"]
        question.display_order = display_order

    # 시드 정의에서 제거된 개발용 문항도 DB에서 제거합니다.
    for question_key, question in existing_questions.items():
        if question_key not in current_question_keys:
            db.delete(question)


def seed_dev_survey() -> None:
    if settings.environment.lower() != "dev":
        raise RuntimeError(
            "개발용 설문 시드는 environment=dev 환경에서만 실행할 수 있습니다."
        )

    db = SessionLocal()

    try:
        survey = get_or_create_survey(db)

        deactivate_other_surveys(db, survey)
        seed_questions(db, survey)

        db.commit()
        db.refresh(survey)

        print("개발용 활성 설문 생성 완료")
        print(f"- 설문: {survey.title}")
        print(f"- 버전: {survey.version}")
        print(f"- 활성 상태: {survey.is_active}")
        print(f"- 문항 수: {len(QUESTION_DEFINITIONS)}")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    seed_dev_survey()
