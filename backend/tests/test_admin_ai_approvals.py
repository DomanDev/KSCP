import uuid
from datetime import date, datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.patient import Patient
from app.models.report_revision import ReportRevision, ReportRevisionStatus
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def ai_approval_context():
    db = SessionLocal()
    user_email = f"ai-approval-user-{uuid.uuid4()}@example.com"
    admin_email = f"ai-approval-admin-{uuid.uuid4()}@example.com"

    user = User(
        email=user_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    admin = User(
        email=admin_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    survey = Survey(
        title=f"AI Approval Survey {uuid.uuid4()}",
        description="AI approval list test survey.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([user, admin, survey])
        db.flush()

        patient = Patient(
            guardian_id=user.id,
            name="Demo Patient",
            birth_date=date(1945, 1, 1),
            gender="FEMALE",
            cognitive_status="SEVERE_DEMENTIA",
            relation="PARENT",
            profile={},
        )
        patient_without_optional_fields = Patient(
            guardian_id=user.id,
            name="Second Demo Patient",
            profile={},
        )
        db.add_all([patient, patient_without_optional_fields])
        db.flush()

        response_with_patient = SurveyResponse(
            user_id=user.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={
                "memory_check": "Sensitive survey answer must not appear in list.",
                "daily_support": "Needs help.",
            },
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        response_for_second_patient = SurveyResponse(
            user_id=user.id,
            survey_id=survey.id,
            patient_id=patient_without_optional_fields.id,
            answers={"memory_check": "Second patient's sensitive answer."},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add_all([response_with_patient, response_for_second_patient])
        db.flush()

        report_with_patient = AIReport(
            survey_response_id=response_with_patient.id,
            user_id=user.id,
            provider="openai",
            model_name="test-model",
            prompt_version="care_report_v1",
            original_result={"summary": "Internal AI output must stay out of list."},
            generation_status=AIReportGenerationStatus.GENERATED.value,
            generated_at=datetime.now(timezone.utc),
        )
        report_for_second_patient = AIReport(
            survey_response_id=response_for_second_patient.id,
            user_id=user.id,
            provider="placeholder",
            model_name=None,
            prompt_version="care_report_v1",
            generation_status=AIReportGenerationStatus.PENDING.value,
        )
        db.add_all([report_with_patient, report_for_second_patient])
        db.flush()

        revision = ReportRevision(
            ai_report_id=report_with_patient.id,
            survey_response_id=response_with_patient.id,
            user_id=user.id,
            revised_result={"summary": "Revised result must stay out of list."},
            review_status=ReportRevisionStatus.REVISED.value,
            reviewed_by=admin.id,
            reviewed_at=datetime.now(timezone.utc),
        )
        db.add(revision)
        db.commit()
        db.refresh(user)
        db.refresh(admin)
        db.refresh(patient)
        db.refresh(patient_without_optional_fields)
        db.refresh(response_with_patient)
        db.refresh(response_for_second_patient)
        db.refresh(report_with_patient)
        db.refresh(report_for_second_patient)
        db.refresh(revision)

        yield {
            "user": user,
            "admin": admin,
            "patient": patient,
            "patient_without_optional_fields": patient_without_optional_fields,
            "response_with_patient": response_with_patient,
            "response_for_second_patient": response_for_second_patient,
            "report_with_patient": report_with_patient,
            "report_for_second_patient": report_for_second_patient,
            "revision": revision,
            "user_headers": {"Authorization": f"Bearer {create_access_token(user.id)}"},
            "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id)}"},
        }
    finally:
        db.rollback()
        db.query(ReportRevision).filter(ReportRevision.user_id == user.id).delete(
            synchronize_session=False
        )
        db.query(AIReport).filter(AIReport.user_id == user.id).delete(synchronize_session=False)
        db.query(SurveyResponse).filter(SurveyResponse.user_id == user.id).delete(
            synchronize_session=False
        )
        db.query(Patient).filter(Patient.guardian_id == user.id).delete(synchronize_session=False)
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(User.email.in_([user_email, admin_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def _age_for(birth_date: date) -> int:
    today = date.today()
    age = today.year - birth_date.year
    if (today.month, today.day) < (birth_date.month, birth_date.day):
        age -= 1
    return age


def test_admin_can_list_ai_approval_items_with_patient_summary(ai_approval_context) -> None:
    response = client.get(
        "/api/admin/ai-approvals",
        headers=ai_approval_context["admin_headers"],
        params={"survey_response_id": str(ai_approval_context["response_with_patient"].id)},
    )

    assert response.status_code == 200
    items = response.json()
    assert len(items) == 1
    item = items[0]
    assert item["id"] == str(ai_approval_context["report_with_patient"].id)
    assert item["schedule_type_ids"] == []
    assert item["survey_response_id"] == str(ai_approval_context["response_with_patient"].id)
    assert item["user_id"] == str(ai_approval_context["user"].id)
    assert item["patient_id"] == str(ai_approval_context["patient"].id)
    assert item["patient_name"] == "Demo Patient"
    assert item["patient_gender"] == "FEMALE"
    assert item["patient_birth_date"] == "1945-01-01"
    assert item["patient_age"] == _age_for(date(1945, 1, 1))
    assert item["cognitive_status"] == "SEVERE_DEMENTIA"
    assert item["score"] is None
    assert item["answer_count"] == 2
    assert item["generation_status"] == AIReportGenerationStatus.GENERATED.value
    assert item["review_status"] == ReportRevisionStatus.REVISED.value
    assert item["latest_revision_id"] == str(ai_approval_context["revision"].id)
    assert item["has_revision"] is True
    assert item["generated_at"] is not None
    assert item["approved_at"] is None
    assert "original_result" not in item
    assert "answers" not in item
    assert "revised_result" not in item
    assert "Internal AI output" not in str(item)
    assert "Sensitive survey answer" not in str(item)
    assert "Revised result" not in str(item)


def test_ai_approval_list_handles_null_optional_patient_fields(ai_approval_context) -> None:
    response = client.get(
        "/api/admin/ai-approvals",
        headers=ai_approval_context["admin_headers"],
        params={
            "survey_response_id": str(
                ai_approval_context["response_for_second_patient"].id
            )
        },
    )

    assert response.status_code == 200
    items = response.json()
    assert len(items) == 1
    item = items[0]
    assert item["id"] == str(ai_approval_context["report_for_second_patient"].id)
    assert item["patient_id"] == str(
        ai_approval_context["patient_without_optional_fields"].id
    )
    assert item["patient_name"] == "Second Demo Patient"
    assert item["patient_gender"] is None
    assert item["patient_birth_date"] is None
    assert item["patient_age"] is None
    assert item["cognitive_status"] is None
    assert item["score"] is None
    assert item["answer_count"] == 1
    assert item["review_status"] is None
    assert item["latest_revision_id"] is None
    assert item["has_revision"] is False


def test_normal_user_cannot_list_ai_approval_items(ai_approval_context) -> None:
    response = client.get(
        "/api/admin/ai-approvals",
        headers=ai_approval_context["user_headers"],
    )

    assert response.status_code == 403
