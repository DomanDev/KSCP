import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditLog, AuditLogAction, AuditTargetType
from app.models.patient import Patient
from app.models.survey import Survey, SurveyQuestion, SurveyQuestionType, SurveyResponse
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def survey_response_context():
    db = SessionLocal()
    title = f"Test Survey {uuid.uuid4()}"
    user_a_email = f"survey-a-{uuid.uuid4()}@example.com"
    user_b_email = f"survey-b-{uuid.uuid4()}@example.com"
    normal_user_email = f"survey-user-{uuid.uuid4()}@example.com"

    user_a = User(
        email=user_a_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    user_b = User(
        email=user_b_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    normal_user = User(
        email=normal_user_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.CAREGIVER.value,
    )
    survey = Survey(
        title=title,
        description="Test survey without patient data.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([user_a, user_b, normal_user, survey])
        db.flush()
        patient_a = Patient(
            guardian_id=user_a.id,
            name="Demo Patient A",
            birth_date=None,
            gender="FEMALE",
            relation="PARENT",
            phone=None,
            diagnosis=None,
            address=None,
            memo=None,
            profile={},
        )
        patient_b = Patient(
            guardian_id=user_b.id,
            name="Demo Patient B",
            birth_date=None,
            gender="MALE",
            relation="PARENT",
            phone=None,
            diagnosis=None,
            address=None,
            memo=None,
            profile={},
        )
        db.add_all([patient_a, patient_b])
        db.flush()

        questions = [
            SurveyQuestion(
                survey_id=survey.id,
                question_key="required_text",
                question_text="Required text",
                question_type=SurveyQuestionType.TEXT.value,
                is_required=True,
                display_order=1,
            ),
            SurveyQuestion(
                survey_id=survey.id,
                question_key="score",
                question_text="Numeric score",
                question_type=SurveyQuestionType.NUMBER.value,
                is_required=True,
                display_order=2,
            ),
            SurveyQuestion(
                survey_id=survey.id,
                question_key="choice",
                question_text="Single choice",
                question_type=SurveyQuestionType.SINGLE_CHOICE.value,
                options={"choices": ["low", "high"]},
                is_required=True,
                display_order=3,
            ),
            SurveyQuestion(
                survey_id=survey.id,
                question_key="multi",
                question_text="Multiple choice",
                question_type=SurveyQuestionType.MULTIPLE_CHOICE.value,
                options={"choices": ["a", "b", "c"]},
                is_required=True,
                display_order=4,
            ),
            SurveyQuestion(
                survey_id=survey.id,
                question_key="flag",
                question_text="Boolean flag",
                question_type=SurveyQuestionType.BOOLEAN.value,
                is_required=True,
                display_order=5,
            ),
            SurveyQuestion(
                survey_id=survey.id,
                question_key="date",
                question_text="Date string",
                question_type=SurveyQuestionType.DATE.value,
                is_required=True,
                display_order=6,
            ),
            SurveyQuestion(
                survey_id=survey.id,
                question_key="optional_notes",
                question_text="Optional notes",
                question_type=SurveyQuestionType.TEXTAREA.value,
                is_required=False,
                display_order=7,
            ),
        ]
        db.add_all(questions)
        db.commit()
        db.refresh(user_a)
        db.refresh(user_b)
        db.refresh(survey)

        yield {
            "survey_id": str(survey.id),
            "user_a_id": str(user_a.id),
            "user_b_id": str(user_b.id),
            "patient_a_id": str(patient_a.id),
            "patient_b_id": str(patient_b.id),
            "user_a_headers": {"Authorization": f"Bearer {create_access_token(user_a.id)}"},
            "user_b_headers": {"Authorization": f"Bearer {create_access_token(user_b.id)}"},
            "normal_user_headers": {
                "Authorization": f"Bearer {create_access_token(normal_user.id)}"
            },
        }
    finally:
        db.rollback()
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_([user_a.id, user_b.id])
            | AuditLog.target_user_id.in_([user_a.id, user_b.id])
        ).delete(synchronize_session=False)
        db.query(SurveyResponse).filter(SurveyResponse.survey_id == survey.id).delete()
        db.query(Patient).filter(Patient.guardian_id.in_([user_a.id, user_b.id])).delete(
            synchronize_session=False
        )
        db.query(SurveyQuestion).filter(SurveyQuestion.survey_id == survey.id).delete()
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(
            User.email.in_([user_a_email, user_b_email, normal_user_email])
        ).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def valid_answers() -> dict:
    return {
        "required_text": "General care support is needed.",
        "score": 4,
        "choice": "low",
        "multi": ["a", "c"],
        "flag": True,
        "date": "2026-05-29",
        "optional_notes": "No urgent issue.",
    }


def test_user_can_submit_and_read_own_survey_response(survey_response_context) -> None:
    submit_response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": survey_response_context["patient_a_id"],
            "answers": valid_answers(),
        },
    )

    assert submit_response.status_code == 201
    submitted = submit_response.json()
    assert submitted["status"] == "SUBMITTED"
    assert submitted["patient_id"] == survey_response_context["patient_a_id"]
    assert submitted["answers"] == valid_answers()
    assert "ai_report" not in submitted
    assert "care_plan" not in submitted

    list_response = client.get(
        "/api/survey-responses/me",
        headers=survey_response_context["user_a_headers"],
    )

    assert list_response.status_code == 200
    listed = list_response.json()
    assert len(listed) == 1
    assert listed[0]["id"] == submitted["id"]
    assert listed[0]["status"] == "SUBMITTED"
    assert listed[0]["patient_id"] == survey_response_context["patient_a_id"]
    assert "answers" not in listed[0]
    assert "ai_report" not in listed[0]
    assert "care_plan" not in listed[0]

    single_response = client.get(
        f"/api/survey-responses/{submitted['id']}",
        headers=survey_response_context["user_a_headers"],
    )

    assert single_response.status_code == 200
    single = single_response.json()
    assert single["id"] == submitted["id"]
    assert single["patient_id"] == survey_response_context["patient_a_id"]
    assert single["answers"] == valid_answers()
    assert "ai_report" not in single
    assert "care_plan" not in single

    db = SessionLocal()
    try:
        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action == AuditLogAction.SURVEY_RESPONSE_SUBMITTED.value,
                AuditLog.target_id == uuid.UUID(submitted["id"]),
            )
            .first()
        )
        assert audit_log is not None
        assert str(audit_log.actor_user_id) == survey_response_context["user_a_id"]
        assert audit_log.actor_role == "USER"
        assert audit_log.target_type == AuditTargetType.SURVEY_RESPONSE.value
        assert str(audit_log.target_user_id) == survey_response_context["user_a_id"]
        assert audit_log.event_metadata == {
            "endpoint": "submit_survey_response",
            "success": True,
            "survey_response_id": submitted["id"],
            "count": len(valid_answers()),
        }
        assert "General care support" not in str(audit_log.event_metadata)
        assert "No urgent issue" not in str(audit_log.event_metadata)
        assert "answers" not in str(audit_log.event_metadata)
    finally:
        db.close()


def test_user_can_submit_survey_response_for_owned_patient(survey_response_context) -> None:
    submit_response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": survey_response_context["patient_a_id"],
            "answers": valid_answers(),
        },
    )

    assert submit_response.status_code == 201
    submitted = submit_response.json()
    assert submitted["patient_id"] == survey_response_context["patient_a_id"]
    assert submitted["user_id"] == survey_response_context["user_a_id"]

    db = SessionLocal()
    try:
        stored = db.query(SurveyResponse).filter(SurveyResponse.id == uuid.UUID(submitted["id"])).one()
        assert str(stored.patient_id) == survey_response_context["patient_a_id"]
        assert str(stored.user_id) == survey_response_context["user_a_id"]
    finally:
        db.close()


def test_resubmission_updates_existing_patient_response(survey_response_context) -> None:
    first_response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": survey_response_context["patient_a_id"],
            "answers": valid_answers(),
        },
    )
    updated_answers = {**valid_answers(), "score": 8, "optional_notes": "Updated."}
    second_response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": survey_response_context["patient_a_id"],
            "answers": updated_answers,
        },
    )

    assert first_response.status_code == 201
    assert second_response.status_code == 201
    assert second_response.json()["id"] == first_response.json()["id"]
    assert second_response.json()["answers"] == updated_answers

    db = SessionLocal()
    try:
        responses = (
            db.query(SurveyResponse)
            .filter(
                SurveyResponse.survey_id
                == uuid.UUID(survey_response_context["survey_id"]),
                SurveyResponse.patient_id
                == uuid.UUID(survey_response_context["patient_a_id"]),
            )
            .all()
        )
        assert len(responses) == 1
        assert responses[0].answers == updated_answers
    finally:
        db.close()


def test_patient_id_is_required(survey_response_context) -> None:
    response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "answers": valid_answers(),
        },
    )

    assert response.status_code == 422


def test_user_cannot_submit_survey_response_for_another_users_patient(
    survey_response_context,
) -> None:
    response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": survey_response_context["patient_b_id"],
            "answers": valid_answers(),
        },
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Patient not found."


def test_unknown_patient_id_is_hidden_as_not_found(survey_response_context) -> None:
    response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": str(uuid.uuid4()),
            "answers": valid_answers(),
        },
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Patient not found."


def test_user_cannot_access_another_users_survey_response(survey_response_context) -> None:
    submit_response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": survey_response_context["patient_a_id"],
            "answers": valid_answers(),
        },
    )
    response_id = submit_response.json()["id"]

    other_user_response = client.get(
        f"/api/survey-responses/{response_id}",
        headers=survey_response_context["user_b_headers"],
    )

    assert other_user_response.status_code == 404


def test_unauthenticated_user_is_rejected(survey_response_context) -> None:
    response = client.post(
        "/api/survey-responses",
        json={
            "survey_id": survey_response_context["survey_id"],
            "answers": valid_answers(),
        },
    )

    assert response.status_code == 401


def test_normal_user_cannot_submit_survey_response(survey_response_context) -> None:
    response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["normal_user_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": survey_response_context["patient_a_id"],
            "answers": valid_answers(),
        },
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Guardian privileges are required."


@pytest.mark.parametrize(
    ("answers", "expected_error"),
    [
        (
            {
                "score": 4,
                "choice": "low",
                "multi": ["a"],
                "flag": True,
                "date": "2026-05-29",
            },
            "Required question is missing: required_text",
        ),
        (
            {
                **valid_answers(),
                "unknown_key": "unexpected",
            },
            "Unknown question key: unknown_key",
        ),
        (
            {
                **valid_answers(),
                "score": "not-a-number",
            },
            "Answer must be a number: score",
        ),
    ],
)
def test_invalid_answers_return_400(
    survey_response_context,
    answers,
    expected_error,
) -> None:
    response = client.post(
        "/api/survey-responses",
        headers=survey_response_context["user_a_headers"],
        json={
            "survey_id": survey_response_context["survey_id"],
            "patient_id": survey_response_context["patient_a_id"],
            "answers": answers,
        },
    )

    assert response.status_code == 400
    assert expected_error in response.json()["detail"]["errors"]
