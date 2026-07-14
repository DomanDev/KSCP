import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.api.endpoints.admin_ai_reports import get_ai_provider
from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.audit_log import AuditLog
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.ai_provider import AIProviderResponse
from app.services.auth_service import AuthService


client = TestClient(app)


class SuccessfulFakeProvider:
    provider_name = "approval-test-provider"
    model_name = "approval-test-model"

    def __init__(self) -> None:
        self.call_count = 0

    def generate_report(
        self,
        prompt_input: dict,
    ) -> AIProviderResponse:
        self.call_count += 1

        return AIProviderResponse(
            result={
                "format": "structured_care_report_v1",
                "summary": "관리자 승인 후 생성된 테스트 결과",
                "risk_level": "low",
                "care_needs": {
                    "mobility": "needs_support",
                },
                "recommendations": [
                    "이동 시 보호자가 보조합니다.",
                ],
                "next_steps": [
                    "관리자가 생성 결과를 검토합니다.",
                ],
                "disclaimer": (
                    "This AI output requires admin review."
                ),
            },
            token_usage={
                "total_tokens": 10,
            },
        )


@pytest.fixture()
def admin_ai_request_approval_context():
    db = SessionLocal()

    user = User(
        email=(
            f"approval-user-{uuid.uuid4()}@example.com"
        ),
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.USER.value,
        is_active=True,
    )

    admin = User(
        email=(
            f"approval-admin-{uuid.uuid4()}@example.com"
        ),
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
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
        db.add_all([user, admin, survey])
        db.flush()

        survey_response = SurveyResponse(
            user_id=user.id,
            survey_id=survey.id,
            answers={
                "mobility_level": "needs_support",
            },
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.flush()

        report = AIReport(
            survey_response_id=survey_response.id,
            user_id=user.id,
            provider="placeholder",
            model_name=None,
            prompt_version="care_report_v1",
            prompt_input_summary={
                "answer_keys": ["mobility_level"],
            },
            generation_status=(
                AIReportGenerationStatus.PENDING.value
            ),
        )
        db.add(report)
        db.flush()

        ai_request = AIRequest(
            user_id=user.id,
            survey_response_id=survey_response.id,
            ai_report_id=report.id,
            status=AIRequestStatus.REQUESTED.value,
        )
        db.add(ai_request)
        db.commit()

        db.refresh(user)
        db.refresh(admin)
        db.refresh(report)
        db.refresh(ai_request)

        yield {
            "db": db,
            "user": user,
            "admin": admin,
            "report": report,
            "ai_request": ai_request,
            "admin_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(admin.id)}"
                )
            },
            "user_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(user.id)}"
                )
            },
        }

    finally:
        app.dependency_overrides.pop(
            get_ai_provider,
            None,
        )
        db.rollback()

        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_(
                [user.id, admin.id]
            )
            | AuditLog.target_user_id.in_(
                [user.id, admin.id]
            )
        ).delete(synchronize_session=False)

        db.query(AIRequest).filter(
            AIRequest.user_id == user.id
        ).delete(synchronize_session=False)

        db.query(AIReport).filter(
            AIReport.user_id == user.id
        ).delete(synchronize_session=False)

        db.query(SurveyResponse).filter(
            SurveyResponse.user_id == user.id
        ).delete(synchronize_session=False)

        db.query(Survey).filter(
            Survey.id == survey.id
        ).delete(synchronize_session=False)

        db.query(User).filter(
            User.id.in_([user.id, admin.id])
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_admin_can_approve_requested_ai_request(
    admin_ai_request_approval_context,
) -> None:
    context = admin_ai_request_approval_context

    response = client.post(
        (
            "/api/admin/ai-approvals/"
            f"{context['report'].id}/approve"
        ),
        headers=context["admin_headers"],
    )

    assert response.status_code == 200

    result = response.json()

    assert result["status"] == "APPROVED"
    assert result["approved_by"] == str(
        context["admin"].id
    )
    assert result["approved_at"] is not None


def test_ai_generation_is_blocked_before_approval(
    admin_ai_request_approval_context,
) -> None:
    context = admin_ai_request_approval_context
    provider = SuccessfulFakeProvider()

    app.dependency_overrides[get_ai_provider] = (
        lambda: provider
    )

    response = client.post(
        (
            "/api/admin/ai-reports/"
            f"{context['report'].id}/generate"
        ),
        headers=context["admin_headers"],
    )

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "AI request must be approved before generation."
    )
    assert provider.call_count == 0


def test_admin_can_generate_after_approval(
    admin_ai_request_approval_context,
) -> None:
    context = admin_ai_request_approval_context
    provider = SuccessfulFakeProvider()

    app.dependency_overrides[get_ai_provider] = (
        lambda: provider
    )

    approve_response = client.post(
        (
            "/api/admin/ai-approvals/"
            f"{context['report'].id}/approve"
        ),
        headers=context["admin_headers"],
    )

    assert approve_response.status_code == 200

    generate_response = client.post(
        (
            "/api/admin/ai-reports/"
            f"{context['report'].id}/generate"
        ),
        headers=context["admin_headers"],
    )

    assert generate_response.status_code == 200
    assert (
        generate_response.json()["generation_status"]
        == "GENERATED"
    )
    assert provider.call_count == 1


def test_non_admin_cannot_approve_ai_request(
    admin_ai_request_approval_context,
) -> None:
    context = admin_ai_request_approval_context

    response = client.post(
        (
            "/api/admin/ai-approvals/"
            f"{context['report'].id}/approve"
        ),
        headers=context["user_headers"],
    )

    assert response.status_code == 403


def test_approved_request_cannot_be_approved_again(
    admin_ai_request_approval_context,
) -> None:
    context = admin_ai_request_approval_context

    request_url = (
        "/api/admin/ai-approvals/"
        f"{context['report'].id}/approve"
    )

    first_response = client.post(
        request_url,
        headers=context["admin_headers"],
    )

    second_response = client.post(
        request_url,
        headers=context["admin_headers"],
    )

    assert first_response.status_code == 200
    assert second_response.status_code == 409


def test_completed_request_returns_report_state_error_first(
    admin_ai_request_approval_context,
) -> None:
    context = admin_ai_request_approval_context
    db = context["db"]
    report = context["report"]
    ai_request = context["ai_request"]
    provider = SuccessfulFakeProvider()

    report.generation_status = (
        AIReportGenerationStatus.GENERATED.value
    )
    report.original_result = {
        "format": "structured_care_report_v1",
        "summary": "Already generated.",
        "risk_level": "low",
        "care_needs": {},
        "recommendations": [],
        "next_steps": [],
        "disclaimer": (
            "This AI output requires admin review."
        ),
    }
    report.generated_at = datetime.now(timezone.utc)
    ai_request.status = AIRequestStatus.COMPLETED.value
    db.commit()

    app.dependency_overrides[get_ai_provider] = (
        lambda: provider
    )

    response = client.post(
        (
            "/api/admin/ai-reports/"
            f"{report.id}/generate"
        ),
        headers=context["admin_headers"],
    )

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "Only PENDING AI reports can be generated."
    )
    assert provider.call_count == 0
