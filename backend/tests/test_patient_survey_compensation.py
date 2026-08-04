import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.patient import Patient
from app.models.survey import (
    Survey,
    SurveyQuestion,
    SurveyQuestionType,
    SurveyResponse,
)
from app.models.user import User, UserRole
from app.services.auth_service import AuthService


client = TestClient(app)


@pytest.fixture()
def patient_survey_compensation_context():
    db = SessionLocal()

    guardian_email = (
        f"compensation-guardian-{uuid.uuid4()}@example.com"
    )
    other_guardian_email = (
        f"compensation-other-{uuid.uuid4()}@example.com"
    )

    guardian = User(
        email=guardian_email,
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
    )

    other_guardian = User(
        email=other_guardian_email,
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
    )

    survey = Survey(
        title=f"Compensation Survey {uuid.uuid4()}",
        description=(
            "Patient and survey compensation test."
        ),
        version=1,
        is_active=True,
    )

    try:
        db.add_all(
            [
                guardian,
                other_guardian,
                survey,
            ]
        )
        db.flush()

        required_question = SurveyQuestion(
            survey_id=survey.id,
            question_key="required_care_reason",
            question_text="돌봄이 필요한 이유",
            question_type=(
                SurveyQuestionType.TEXTAREA.value
            ),
            is_required=True,
            display_order=1,
        )

        db.add(required_question)
        db.commit()

        db.refresh(guardian)
        db.refresh(other_guardian)
        db.refresh(survey)

        yield {
            "db": db,
            "guardian": guardian,
            "other_guardian": other_guardian,
            "survey": survey,
            "guardian_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(guardian.id)}"
                )
            },
            "other_guardian_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(other_guardian.id)}"
                )
            },
        }

    finally:
        db.rollback()

        user_ids = [
            guardian.id,
            other_guardian.id,
        ]

        db.query(SurveyResponse).filter(
            SurveyResponse.user_id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.query(Patient).filter(
            Patient.guardian_id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.query(SurveyQuestion).filter(
            SurveyQuestion.survey_id == survey.id
        ).delete(synchronize_session=False)

        db.query(Survey).filter(
            Survey.id == survey.id
        ).delete(synchronize_session=False)

        db.query(User).filter(
            User.id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_created_patient_can_be_deleted_after_survey_failure(
    patient_survey_compensation_context,
) -> None:
    db = patient_survey_compensation_context["db"]
    guardian_headers = (
        patient_survey_compensation_context[
            "guardian_headers"
        ]
    )
    survey = (
        patient_survey_compensation_context["survey"]
    )

    # 1. 프론트의 첫 번째 단계와 같이 환자를 생성합니다.
    create_patient_response = client.post(
        "/api/patients",
        headers=guardian_headers,
        follow_redirects=False,
        json={
            "name": "Compensation Test Patient",
            "birth_date": "1950-01-01",
            "gender": "남",
            "relation": "부",
            "profile": {
                "test": "patient-survey-compensation"
            },
        },
    )

    assert create_patient_response.status_code == 201

    patient_data = create_patient_response.json()
    patient_id = uuid.UUID(patient_data["id"])

    assert patient_data["care_status"] == "REGISTERED"

    # 2. 필수 답변을 누락시켜 설문 저장 실패를 재현합니다.
    survey_response = client.post(
        "/api/survey-responses",
        headers=guardian_headers,
        json={
            "survey_id": str(survey.id),
            "patient_id": str(patient_id),
            "answers": {},
        },
    )

    assert survey_response.status_code == 400

    detail = survey_response.json()["detail"]

    assert (
        detail["message"]
        == "Invalid survey answers."
    )
    assert detail["errors"]

    db.expire_all()

    assert (
        db.query(SurveyResponse)
        .filter(
            SurveyResponse.patient_id == patient_id
        )
        .count()
        == 0
    )

    # 3. 프론트의 보상 동작처럼 생성한 환자를 삭제합니다.
    delete_response = client.delete(
        f"/api/patients/{patient_id}",
        headers=guardian_headers,
    )

    assert delete_response.status_code == 204

    # 4. 삭제된 환자가 API와 DB 모두에 남지 않았는지 확인합니다.
    get_response = client.get(
        f"/api/patients/{patient_id}",
        headers=guardian_headers,
    )

    assert get_response.status_code == 404
    assert (
        get_response.json()["detail"]
        == "Patient not found."
    )

    db.expire_all()

    assert db.get(Patient, patient_id) is None


def test_other_guardian_cannot_delete_compensation_patient(
    patient_survey_compensation_context,
) -> None:
    guardian_headers = (
        patient_survey_compensation_context[
            "guardian_headers"
        ]
    )
    other_guardian_headers = (
        patient_survey_compensation_context[
            "other_guardian_headers"
        ]
    )

    create_patient_response = client.post(
        "/api/patients/",
        headers=guardian_headers,
        json={
            "name": "Ownership Test Patient",
            "profile": {},
        },
    )

    assert create_patient_response.status_code == 201

    patient_id = create_patient_response.json()["id"]

    # 다른 보호자가 동일한 ID로 삭제를 시도해도
    # 존재 여부를 숨기기 위해 404를 반환해야 합니다.
    unauthorized_delete_response = client.delete(
        f"/api/patients/{patient_id}",
        headers=other_guardian_headers,
    )

    assert (
        unauthorized_delete_response.status_code
        == 404
    )
    assert (
        unauthorized_delete_response.json()["detail"]
        == "Patient not found."
    )

    # 실제 소유자의 환자는 그대로 남아 있어야 합니다.
    owner_get_response = client.get(
        f"/api/patients/{patient_id}",
        headers=guardian_headers,
    )

    assert owner_get_response.status_code == 200

    # 테스트 정리를 위해 실제 소유자로 삭제합니다.
    owner_delete_response = client.delete(
        f"/api/patients/{patient_id}",
        headers=guardian_headers,
    )

    assert owner_delete_response.status_code == 204
