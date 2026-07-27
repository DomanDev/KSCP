import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.audit_log import (
    AuditActorRole,
    AuditLog,
    AuditLogAction,
    AuditTargetType,
)
from app.models.patient import Patient
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def admin_survey_response_context():
    db = SessionLocal()
    suffix = uuid.uuid4()
    admin = User(
        email=f"admin-survey-response-{suffix}@example.com",
        name="Survey Admin",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    guardian = User(
        email=f"guardian-survey-response-{suffix}@example.com",
        name="Survey Guardian",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    try:
        db.add_all([admin, guardian])
        db.flush()
        patient = Patient(
            guardian_id=guardian.id,
            name="Survey Patient",
            profile={},
        )
        survey = Survey(
            title=f"Admin survey response test {suffix}",
            version=1,
            is_active=False,
        )
        db.add_all([patient, survey])
        db.flush()
        survey_response = SurveyResponse(
            user_id=guardian.id,
            patient_id=patient.id,
            survey_id=survey.id,
            answers={"safe_test_question": "test answer"},
            status=SurveyResponseStatus.SUBMITTED.value,
        )
        db.add(survey_response)
        db.commit()
        db.refresh(admin)
        db.refresh(guardian)
        db.refresh(survey_response)

        yield {
            "admin": admin,
            "guardian": guardian,
            "survey_response": survey_response,
            "admin_headers": {
                "Authorization": f"Bearer {create_access_token(admin.id)}"
            },
            "guardian_headers": {
                "Authorization": f"Bearer {create_access_token(guardian.id)}"
            },
        }
    finally:
        db.rollback()
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_([admin.id, guardian.id])
            | AuditLog.target_user_id.in_([admin.id, guardian.id])
        ).delete(synchronize_session=False)
        db.query(SurveyResponse).filter(
            SurveyResponse.id == survey_response.id
        ).delete(synchronize_session=False)
        db.query(Patient).filter(Patient.id == patient.id).delete(
            synchronize_session=False
        )
        db.query(Survey).filter(Survey.id == survey.id).delete(
            synchronize_session=False
        )
        db.query(User).filter(User.id.in_([admin.id, guardian.id])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_can_view_survey_response_and_creates_safe_audit_log(
    admin_survey_response_context,
) -> None:
    survey_response = admin_survey_response_context["survey_response"]
    request_id = f"admin-survey-response-{uuid.uuid4()}"

    response = client.get(
        f"/api/admin/survey-responses/{survey_response.id}",
        headers={
            **admin_survey_response_context["admin_headers"],
            "x-request-id": request_id,
        },
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["id"] == str(survey_response.id)
    assert payload["answers"] == {"safe_test_question": "test answer"}

    db = SessionLocal()
    try:
        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action
                == AuditLogAction.ADMIN_VIEWED_SURVEY_RESPONSE.value,
                AuditLog.request_id == request_id,
            )
            .one()
        )
        assert audit_log.actor_user_id == admin_survey_response_context["admin"].id
        assert audit_log.actor_role == AuditActorRole.ADMIN.value
        assert audit_log.target_type == AuditTargetType.SURVEY_RESPONSE.value
        assert audit_log.target_id == survey_response.id
        assert audit_log.target_user_id == admin_survey_response_context["guardian"].id
        assert audit_log.event_metadata == {
            "endpoint": "get_admin_survey_response",
            "success": True,
            "survey_response_id": str(survey_response.id),
        }
        assert "answers" not in str(audit_log.event_metadata)
    finally:
        db.close()


def test_non_admin_cannot_view_admin_survey_response(
    admin_survey_response_context,
) -> None:
    response = client.get(
        "/api/admin/survey-responses/"
        f"{admin_survey_response_context['survey_response'].id}",
        headers=admin_survey_response_context["guardian_headers"],
    )

    assert response.status_code == 403


def test_missing_admin_survey_response_returns_404(
    admin_survey_response_context,
) -> None:
    response = client.get(
        f"/api/admin/survey-responses/{uuid.uuid4()}",
        headers=admin_survey_response_context["admin_headers"],
    )

    assert response.status_code == 404
