from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import SessionLocal
from app.models.survey import Survey, SurveyQuestion, SurveyQuestionType

SURVEY_TITLE = "MVP Healthcare Care Needs Survey"
SURVEY_DESCRIPTION = "A fixed MVP survey for collecting basic care needs information."
SURVEY_VERSION = 1

QUESTIONS = [
    {
        "question_key": "age_range",
        "question_text": "What is the care recipient's age range?",
        "question_type": SurveyQuestionType.SINGLE_CHOICE.value,
        "options": {
            "choices": ["under_18", "18_39", "40_64", "65_74", "75_or_older"]
        },
        "is_required": True,
        "display_order": 1,
    },
    {
        "question_key": "care_needed_reason",
        "question_text": "What is the main reason care support is needed?",
        "question_type": SurveyQuestionType.MULTIPLE_CHOICE.value,
        "options": {
            "choices": [
                "post_hospital_support",
                "mobility_support",
                "daily_living_support",
                "medication_support",
                "other",
            ]
        },
        "is_required": True,
        "display_order": 2,
    },
    {
        "question_key": "mobility_level",
        "question_text": "What is the current mobility level?",
        "question_type": SurveyQuestionType.SINGLE_CHOICE.value,
        "options": {
            "choices": ["independent", "uses_assistive_device", "needs_some_help", "needs_full_help"]
        },
        "is_required": True,
        "display_order": 3,
    },
    {
        "question_key": "medication_support_needed",
        "question_text": "Is medication reminder or support needed?",
        "question_type": SurveyQuestionType.BOOLEAN.value,
        "options": None,
        "is_required": True,
        "display_order": 4,
    },
    {
        "question_key": "preferred_contact_method",
        "question_text": "What is the preferred contact method?",
        "question_type": SurveyQuestionType.SINGLE_CHOICE.value,
        "options": {"choices": ["email", "phone", "no_preference"]},
        "is_required": False,
        "display_order": 5,
    },
    {
        "question_key": "additional_notes",
        "question_text": "Additional non-urgent care notes.",
        "question_type": SurveyQuestionType.TEXTAREA.value,
        "options": None,
        "is_required": False,
        "display_order": 6,
    },
]


def main() -> int:
    db = SessionLocal()
    try:
        survey = (
            db.query(Survey)
            .filter(Survey.title == SURVEY_TITLE, Survey.version == SURVEY_VERSION)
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
            print("Fixed survey created.")
        else:
            survey.description = SURVEY_DESCRIPTION
            survey.is_active = True
            print("Fixed survey already exists; metadata updated.")

        existing_questions = {
            question.question_key: question
            for question in db.query(SurveyQuestion).filter(SurveyQuestion.survey_id == survey.id).all()
        }

        created_count = 0
        updated_count = 0
        for question_data in QUESTIONS:
            question = existing_questions.get(question_data["question_key"])
            if question is None:
                question = SurveyQuestion(survey_id=survey.id, **question_data)
                db.add(question)
                created_count += 1
            else:
                for field, value in question_data.items():
                    setattr(question, field, value)
                updated_count += 1

        db.commit()
        print(f"Questions created: {created_count}")
        print(f"Questions updated: {updated_count}")
        return 0
    except Exception:
        db.rollback()
        print("Failed to seed fixed survey.", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
