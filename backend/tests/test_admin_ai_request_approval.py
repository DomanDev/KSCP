import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.api.endpoints.admin_ai_approvals import get_ai_provider
from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.audit_log import AuditLog
from app.models.patient import Patient
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.ai_provider import AIProviderResponse
from app.services.auth_service import AuthService
from app.services.fake_ai_provider import DevelopmentFakeAIProvider


client = TestClient(app)


class CountingFakeProvider:
    provider_name = "approval-test-provider"
    model_name = "approval-test-model"

    def __init__(self) -> None:
        self.call_count = 0
        self._delegate = DevelopmentFakeAIProvider(self.model_name)

    def generate_report(self, prompt_input: dict) -> AIProviderResponse:
        self.call_count += 1
        return self._delegate.generate_report(prompt_input)


class FailingFakeProvider:
    provider_name = "approval-failing-provider"
    model_name = "approval-failing-model"

    def __init__(self) -> None:
        self.call_count = 0

    def generate_report(self, prompt_input: dict) -> AIProviderResponse:
        self.call_count += 1
        raise RuntimeError("provider failed with secret sk-approval-test")


@pytest.fixture()
def approval_context():
    db = SessionLocal()
    guardian_email = f"approval-guardian-{uuid.uuid4()}@example.com"
    admin_email = f"approval-admin-{uuid.uuid4()}@example.com"

    guardian = User(
        email=guardian_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
        is_active=True,
    )
    admin = User(
        email=admin_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
        is_active=True,
    )
    survey = Survey(
        title=f"Approval Test {uuid.uuid4()}",
        description="Admin approval test survey.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([guardian, admin, survey])
        db.flush()
        patient = Patient(
            guardian_id=guardian.id,
            name="Approval Test Patient",
            profile={},
        )
        db.add(patient)
        db.flush()
        survey_response = SurveyResponse(
            user_id=guardian.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={"mobility_level": "needs_support"},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.flush()
        report = AIReport(
            survey_response_id=survey_response.id,
            user_id=guardian.id,
            provider="placeholder",
            prompt_version="care_report_v1",
            prompt_input_summary={"answer_keys": ["mobility_level"]},
            generation_status=AIReportGenerationStatus.PENDING.value,
        )
        db.add(report)
        db.flush()
        ai_request = AIRequest(
            user_id=guardian.id,
            survey_response_id=survey_response.id,
            ai_report_id=report.id,
            status=AIRequestStatus.REQUESTED.value,
        )
        db.add(ai_request)
        db.commit()
        db.refresh(report)
        db.refresh(ai_request)

        yield {
            "db": db,
            "guardian": guardian,
            "admin": admin,
            "survey": survey,
            "patient": patient,
            "survey_response": survey_response,
            "report": report,
            "ai_request": ai_request,
            "admin_headers": {
                "Authorization": f"Bearer {create_access_token(admin.id)}"
            },
            "guardian_headers": {
                "Authorization": f"Bearer {create_access_token(guardian.id)}"
            },
        }
    finally:
        app.dependency_overrides.pop(get_ai_provider, None)
        db.rollback()
        user_ids = [guardian.id, admin.id]
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_(user_ids)
            | AuditLog.target_user_id.in_(user_ids)
        ).delete(synchronize_session=False)
        db.query(AIRequest).filter(AIRequest.user_id == guardian.id).delete(
            synchronize_session=False
        )
        db.query(AIReport).filter(AIReport.user_id == guardian.id).delete(
            synchronize_session=False
        )
        db.query(SurveyResponse).filter(
            SurveyResponse.user_id == guardian.id
        ).delete(synchronize_session=False)
        db.query(Patient).filter(Patient.guardian_id == guardian.id).delete(
            synchronize_session=False
        )
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(User.id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_approves_request_and_generates_linked_report(approval_context) -> None:
    context = approval_context
    provider = CountingFakeProvider()
    app.dependency_overrides[get_ai_provider] = lambda: provider

    response = client.post(
        f"/api/admin/ai-approvals/{context['ai_request'].id}/approve-and-generate",
        headers=context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["ai_request"]["status"] == AIRequestStatus.APPROVED.value
    assert data["ai_request"]["approved_by"] == str(context["admin"].id)
    assert data["ai_request"]["approved_at"] is not None
    assert data["ai_report"]["id"] == str(context["report"].id)
    assert data["ai_report"]["generation_status"] == AIReportGenerationStatus.GENERATED.value
    assert provider.call_count == 1


def test_non_admin_cannot_approve_and_generate(approval_context) -> None:
    context = approval_context
    provider = CountingFakeProvider()
    app.dependency_overrides[get_ai_provider] = lambda: provider

    response = client.post(
        f"/api/admin/ai-approvals/{context['ai_request'].id}/approve-and-generate",
        headers=context["guardian_headers"],
    )

    assert response.status_code == 403
    assert provider.call_count == 0


def test_non_requested_ai_request_is_not_processed_again(approval_context) -> None:
    context = approval_context
    provider = CountingFakeProvider()
    context["ai_request"].status = AIRequestStatus.APPROVED.value
    context["db"].commit()
    app.dependency_overrides[get_ai_provider] = lambda: provider

    response = client.post(
        f"/api/admin/ai-approvals/{context['ai_request'].id}/approve-and-generate",
        headers=context["admin_headers"],
    )

    assert response.status_code == 409
    assert provider.call_count == 0


def test_missing_ai_request_returns_404(approval_context) -> None:
    provider = CountingFakeProvider()
    app.dependency_overrides[get_ai_provider] = lambda: provider

    response = client.post(
        f"/api/admin/ai-approvals/{uuid.uuid4()}/approve-and-generate",
        headers=approval_context["admin_headers"],
    )

    assert response.status_code == 404
    assert provider.call_count == 0


def test_provider_failure_is_stored_without_raw_exception(approval_context) -> None:
    context = approval_context
    provider = FailingFakeProvider()
    app.dependency_overrides[get_ai_provider] = lambda: provider

    response = client.post(
        f"/api/admin/ai-approvals/{context['ai_request'].id}/approve-and-generate",
        headers=context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["ai_request"]["status"] == AIRequestStatus.APPROVED.value
    assert data["ai_report"]["generation_status"] == AIReportGenerationStatus.FAILED.value
    assert data["ai_report"]["error_message"] == "AI generation provider failed."
    assert "sk-approval-test" not in str(data)
    assert provider.call_count == 1
