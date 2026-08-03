import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.audit_log import AuditLog, AuditLogAction, AuditTargetType
from app.models.patient import Patient
from app.models.report_revision import (
    ReportRevision,
    ReportRevisionStatus,
)
from app.models.survey import (
    Survey,
    SurveyQuestion,
    SurveyQuestionType,
    SurveyResponse,
    SurveyResponseStatus,
)
from app.models.user import User, UserRole
from app.api.endpoints.admin_ai_reports import get_ai_provider
from app.api.endpoints.admin_ai_approvals import (
    get_ai_provider as get_ai_approval_provider,
)
from app.services.ai_provider import (
    AIProviderResponse,
    PlaceholderAIProvider,
)
from app.services.auth_service import AuthService
from app.services.fake_ai_provider import DevelopmentFakeAIProvider

client = TestClient(app)


class SuccessfulAdminFakeProvider:
    provider_name = "admin-fake-provider"
    model_name = "admin-fake-model-v1"

    def generate_report(self, prompt_input: dict) -> AIProviderResponse:
        assert prompt_input["answer_keys"] == ["care_needed_reason"]
        return AIProviderResponse(
            result=DevelopmentFakeAIProvider().generate_report({}).result_dict(),
            token_usage={"total_tokens": 21},
        )


class FailingAdminFakeProvider:
    provider_name = "admin-fake-provider"
    model_name = "admin-fake-model-v1"

    def generate_report(self, prompt_input: dict) -> AIProviderResponse:
        raise RuntimeError("fake provider failure with key sk-admin-test-secret")


def link_approved_request(db, report_id, survey_response, admin) -> AIRequest:
    ai_request = AIRequest(
        user_id=survey_response.user_id,
        survey_response_id=survey_response.id,
        ai_report_id=report_id,
        status=AIRequestStatus.APPROVED.value,
        approved_by=admin.id,
        approved_at=datetime.now(timezone.utc),
    )
    db.add(ai_request)
    db.commit()
    return ai_request


@pytest.fixture()
def admin_ai_report_context():
    db = SessionLocal()
    user_email = f"ai-report-user-{uuid.uuid4()}@example.com"
    admin_email = f"ai-report-admin-{uuid.uuid4()}@example.com"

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
        title=f"Admin AI Report Test {uuid.uuid4()}",
        description="Test survey without patient data.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([user, admin, survey])
        db.flush()

        patient = Patient(guardian_id=user.id, name="AI Report Test Patient", profile={})
        db.add(patient)
        db.flush()

        question = SurveyQuestion(
            survey_id=survey.id,
            question_key="care_needed_reason",
            question_text="Care reason",
            question_type=SurveyQuestionType.TEXTAREA.value,
            is_required=True,
            display_order=1,
        )
        db.add(question)
        db.flush()

        survey_response = SurveyResponse(
            user_id=user.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={"care_needed_reason": "Sensitive answer must stay out of response."},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.commit()
        db.refresh(user)
        db.refresh(admin)
        db.refresh(survey_response)

        yield {
            "db": db,
            "user": user,
            "admin": admin,
            "survey": survey,
            "survey_response": survey_response,
            "user_headers": {"Authorization": f"Bearer {create_access_token(user.id)}"},
            "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id)}"},
        }
    finally:
        db.rollback()
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_([user.id, admin.id])
            | AuditLog.target_user_id.in_([user.id, admin.id])
        ).delete(synchronize_session=False)
        db.query(ReportRevision).filter(
            ReportRevision.user_id == user.id
        ).delete(
            synchronize_session=False
        )
        db.query(AIRequest).filter(AIRequest.user_id == user.id).delete(
            synchronize_session=False
        )
        db.query(AIReport).filter(AIReport.survey_response_id == survey_response.id).delete()
        db.query(SurveyResponse).filter(SurveyResponse.id == survey_response.id).delete()
        db.query(Patient).filter(Patient.id == patient.id).delete()
        db.query(SurveyQuestion).filter(SurveyQuestion.survey_id == survey.id).delete()
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(User.email.in_([user_email, admin_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_can_create_pending_ai_report(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    admin = admin_ai_report_context["admin"]

    response = client.post(
        f"/api/admin/ai-reports/from-response/{survey_response.id}",
        headers=admin_ai_report_context["admin_headers"],
    )

    assert response.status_code == 201
    data = response.json()
    assert data["survey_response_id"] == str(survey_response.id)
    assert data["user_id"] == str(survey_response.user_id)
    assert data["generation_status"] == AIReportGenerationStatus.PENDING.value
    assert data["prompt_input_summary"]["answer_keys"] == ["care_needed_reason"]
    assert data["prompt_input_summary"]["normalized_answers"] == {
        "structured_facts": {},
        "user_narrative_notes": {
            "care_needed_reason": "Sensitive answer must stay out of response."
        },
    }
    assert "raw_answers" not in data["prompt_input_summary"]
    assert "original_result" not in data
    assert "token_usage" not in data
    assert "error_message" not in data

    audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == AuditLogAction.ADMIN_CREATED_AI_REPORT.value,
            AuditLog.target_id == uuid.UUID(data["id"]),
        )
        .first()
    )
    assert audit_log is not None
    assert audit_log.actor_user_id == admin.id
    assert audit_log.actor_role == "ADMIN"
    assert audit_log.target_type == AuditTargetType.AI_REPORT.value
    assert audit_log.target_user_id == survey_response.user_id
    assert audit_log.event_metadata == {
        "endpoint": "create_ai_report_from_response",
        "success": True,
        "ai_report_id": data["id"],
        "survey_response_id": str(survey_response.id),
    }
    assert "Sensitive answer" not in str(audit_log.event_metadata)
    assert "prompt_input_summary" not in str(audit_log.event_metadata)
    assert "original_result" not in str(audit_log.event_metadata)


def test_normal_user_cannot_create_pending_ai_report(admin_ai_report_context) -> None:
    survey_response = admin_ai_report_context["survey_response"]

    response = client.post(
        f"/api/admin/ai-reports/from-response/{survey_response.id}",
        headers=admin_ai_report_context["user_headers"],
    )

    assert response.status_code == 403


def test_admin_can_list_ai_reports_without_sensitive_detail(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="openai",
        prompt_version="care_report_v1",
        prompt_input_summary={"answer_keys": ["care_needed_reason"]},
        original_result={"summary": "Internal generated result."},
        token_usage={"total_tokens": 42},
        generation_status=AIReportGenerationStatus.GENERATED.value,
        generated_at=datetime.now(timezone.utc),
    )
    db.add(report)
    db.commit()

    response = client.get(
        "/api/admin/ai-reports",
        headers=admin_ai_report_context["admin_headers"],
        params={"generation_status": AIReportGenerationStatus.GENERATED.value},
    )

    assert response.status_code == 200
    reports = response.json()
    listed = [item for item in reports if item["id"] == str(report.id)]
    assert len(listed) == 1
    assert listed[0]["generation_status"] == AIReportGenerationStatus.GENERATED.value
    assert listed[0]["generated_at"] is not None
    assert "prompt_input_summary" not in listed[0]
    assert "original_result" not in listed[0]
    assert "token_usage" not in listed[0]
    assert "error_message" not in listed[0]


def test_admin_can_get_ai_report_detail(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    admin = admin_ai_report_context["admin"]
    report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="openai",
        prompt_version="care_report_v1",
        prompt_input_summary={"answer_keys": ["care_needed_reason"]},
        original_result={"summary": "Internal generated result."},
        token_usage={"total_tokens": 42},
        generation_status=AIReportGenerationStatus.GENERATED.value,
        generated_at=datetime.now(timezone.utc),
    )
    db.add(report)
    db.commit()

    response = client.get(
        f"/api/admin/ai-reports/{report.id}",
        headers=admin_ai_report_context["admin_headers"],
    )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == str(report.id)
    assert data["prompt_input_summary"] == {"answer_keys": ["care_needed_reason"]}
    assert data["original_result"] == {"summary": "Internal generated result."}
    assert data["token_usage"] == {"total_tokens": 42}
    assert "Sensitive answer" not in str(data["original_result"])

    audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == AuditLogAction.ADMIN_VIEWED_AI_REPORT.value,
            AuditLog.target_id == report.id,
        )
        .first()
    )
    assert audit_log is not None
    assert audit_log.actor_user_id == admin.id
    assert audit_log.actor_role == "ADMIN"
    assert audit_log.target_type == AuditTargetType.AI_REPORT.value
    assert audit_log.target_user_id == survey_response.user_id
    assert audit_log.event_metadata == {
        "endpoint": "get_admin_ai_report",
        "success": True,
        "ai_report_id": str(report.id),
        "survey_response_id": str(survey_response.id),
    }
    assert "Internal generated result" not in str(audit_log.event_metadata)
    assert "prompt_input_summary" not in str(audit_log.event_metadata)
    assert "token_usage" not in str(audit_log.event_metadata)
    assert "error_message" not in str(audit_log.event_metadata)


def test_normal_user_cannot_read_ai_reports(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="openai",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.PENDING.value,
    )
    db.add(report)
    db.commit()

    list_response = client.get(
        "/api/admin/ai-reports",
        headers=admin_ai_report_context["user_headers"],
    )
    detail_response = client.get(
        f"/api/admin/ai-reports/{report.id}",
        headers=admin_ai_report_context["user_headers"],
    )

    assert list_response.status_code == 403
    assert detail_response.status_code == 403


def test_missing_ai_report_detail_returns_404(admin_ai_report_context) -> None:
    response = client.get(
        f"/api/admin/ai-reports/{uuid.uuid4()}",
        headers=admin_ai_report_context["admin_headers"],
    )

    assert response.status_code == 404


def test_duplicate_active_ai_report_returns_conflict(admin_ai_report_context) -> None:
    survey_response = admin_ai_report_context["survey_response"]
    url = f"/api/admin/ai-reports/from-response/{survey_response.id}"

    first_response = client.post(url, headers=admin_ai_report_context["admin_headers"])
    second_response = client.post(url, headers=admin_ai_report_context["admin_headers"])

    assert first_response.status_code == 201
    assert second_response.status_code == 409
    assert second_response.json()["detail"] == (
        "An active AI report already exists for this survey response."
    )


def test_missing_survey_response_returns_404(admin_ai_report_context) -> None:
    response = client.post(
        f"/api/admin/ai-reports/from-response/{uuid.uuid4()}",
        headers=admin_ai_report_context["admin_headers"],
    )

    assert response.status_code == 404


def test_failed_report_does_not_block_new_pending_report(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    failed_report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="openai",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.FAILED.value,
        error_message="Safe failure summary.",
    )
    db.add(failed_report)
    db.commit()

    response = client.post(
        f"/api/admin/ai-reports/from-response/{survey_response.id}",
        headers=admin_ai_report_context["admin_headers"],
    )

    assert response.status_code == 201
    assert response.json()["generation_status"] == AIReportGenerationStatus.PENDING.value


def test_admin_generate_with_placeholder_marks_report_failed(
    admin_ai_report_context,
) -> None:
    db = admin_ai_report_context["db"]
    survey_response = (
        admin_ai_report_context["survey_response"]
    )

    create_response = client.post(
        (
            "/api/admin/ai-reports/from-response/"
            f"{survey_response.id}"
        ),
        headers=(
            admin_ai_report_context["admin_headers"]
        ),
    )

    assert create_response.status_code == 201

    report_id = create_response.json()["id"]

    link_approved_request(
        db,
        uuid.UUID(report_id),
        survey_response,
        admin_ai_report_context["admin"],
    )

    # 로컬 .env의 AI_PROVIDER 값과 관계없이
    # 이 테스트에서는 PlaceholderAIProvider를 명시적으로 사용합니다.
    app.dependency_overrides[
        get_ai_provider
    ] = lambda: PlaceholderAIProvider()

    try:
        response = client.post(
            (
                "/api/admin/ai-reports/"
                f"{report_id}/generate"
            ),
            headers=(
                admin_ai_report_context[
                    "admin_headers"
                ]
            ),
        )
    finally:
        app.dependency_overrides.pop(
            get_ai_provider,
            None,
        )

    assert response.status_code == 200

    data = response.json()

    assert (
        data["generation_status"]
        == AIReportGenerationStatus.FAILED.value
    )
    assert data["provider"] == "placeholder"
    assert data["original_result"] is None
    assert data["generated_at"] is None
    assert (
        data["error_message"]
        == "AI generation provider failed."
    )

def test_admin_generate_with_fake_success_provider(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    admin = admin_ai_report_context["admin"]
    create_response = client.post(
        f"/api/admin/ai-reports/from-response/{survey_response.id}",
        headers=admin_ai_report_context["admin_headers"],
    )
    report_id = create_response.json()["id"]
    link_approved_request(
        db,
        uuid.UUID(report_id),
        survey_response,
        admin,
    )
    app.dependency_overrides[get_ai_provider] = lambda: SuccessfulAdminFakeProvider()

    try:
        response = client.post(
            f"/api/admin/ai-reports/{report_id}/generate",
            headers=admin_ai_report_context["admin_headers"],
        )
    finally:
        app.dependency_overrides.pop(get_ai_provider, None)

    assert response.status_code == 200
    data = response.json()
    assert data["generation_status"] == AIReportGenerationStatus.GENERATED.value
    assert data["provider"] == "admin-fake-provider"
    assert data["model_name"] == "admin-fake-model-v1"
    assert data["original_result"]["format"] == "structured_care_report_v1"
    assert len(data["original_result"]["weeklySchedule"]) == 7
    assert data["original_result"]["vipPlan"]["emergencyProtocol"]
    assert data["token_usage"] == {"total_tokens": 21}
    assert data["generated_at"] is not None
    assert data["error_message"] is None
    assert "Sensitive answer" not in str(data["original_result"])

    audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == AuditLogAction.ADMIN_TRIGGERED_AI_GENERATION.value,
            AuditLog.target_id == uuid.UUID(report_id),
        )
        .order_by(AuditLog.created_at.desc())
        .first()
    )
    assert audit_log is not None
    assert audit_log.actor_user_id == admin.id
    assert audit_log.actor_role == "ADMIN"
    assert audit_log.target_type == AuditTargetType.AI_REPORT.value
    assert audit_log.target_user_id == survey_response.user_id
    assert audit_log.event_metadata == {
        "endpoint": "trigger_ai_generation",
        "success": True,
        "status_before": AIReportGenerationStatus.PENDING.value,
        "status_after": AIReportGenerationStatus.GENERATED.value,
        "ai_report_id": report_id,
    }
    assert "weeklySchedule" not in str(audit_log.event_metadata)
    assert "token_usage" not in str(audit_log.event_metadata)
    assert "prompt" not in str(audit_log.event_metadata)


def test_admin_generate_with_fake_failure_provider(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    admin = admin_ai_report_context["admin"]
    create_response = client.post(
        f"/api/admin/ai-reports/from-response/{survey_response.id}",
        headers=admin_ai_report_context["admin_headers"],
    )
    report_id = create_response.json()["id"]
    link_approved_request(
        db,
        uuid.UUID(report_id),
        survey_response,
        admin,
    )
    app.dependency_overrides[get_ai_provider] = lambda: FailingAdminFakeProvider()

    try:
        response = client.post(
            f"/api/admin/ai-reports/{report_id}/generate",
            headers=admin_ai_report_context["admin_headers"],
        )
    finally:
        app.dependency_overrides.pop(get_ai_provider, None)

    assert response.status_code == 200
    data = response.json()
    assert data["generation_status"] == AIReportGenerationStatus.FAILED.value
    assert data["provider"] == "admin-fake-provider"
    assert data["model_name"] == "admin-fake-model-v1"
    assert data["original_result"] is None
    assert data["token_usage"] is None
    assert data["generated_at"] is None
    assert "sk-" not in data["error_message"]
    assert data["error_message"] == "AI generation provider failed."

    audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == AuditLogAction.ADMIN_TRIGGERED_AI_GENERATION.value,
            AuditLog.target_id == uuid.UUID(report_id),
        )
        .order_by(AuditLog.created_at.desc())
        .first()
    )
    assert audit_log is not None
    assert audit_log.actor_user_id == admin.id
    assert audit_log.actor_role == "ADMIN"
    assert audit_log.target_type == AuditTargetType.AI_REPORT.value
    assert audit_log.target_user_id == survey_response.user_id
    assert audit_log.event_metadata == {
        "endpoint": "trigger_ai_generation",
        "success": False,
        "status_before": AIReportGenerationStatus.PENDING.value,
        "status_after": AIReportGenerationStatus.FAILED.value,
        "safe_failure_category": "ai_generation_failed",
        "ai_report_id": report_id,
    }
    assert "sk-" not in str(audit_log.event_metadata)
    assert "provider failure" not in str(audit_log.event_metadata)
    assert "token_usage" not in str(audit_log.event_metadata)


def test_normal_user_cannot_generate_ai_report(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="openai",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.PENDING.value,
    )
    db.add(report)
    db.commit()

    response = client.post(
        f"/api/admin/ai-reports/{report.id}/generate",
        headers=admin_ai_report_context["user_headers"],
    )

    assert response.status_code == 403


def test_generate_missing_ai_report_returns_404(admin_ai_report_context) -> None:
    response = client.post(
        f"/api/admin/ai-reports/{uuid.uuid4()}/generate",
        headers=admin_ai_report_context["admin_headers"],
    )

    assert response.status_code == 404


def test_generate_non_pending_ai_report_returns_conflict(admin_ai_report_context) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="openai",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.GENERATED.value,
        original_result={"summary": "Already generated."},
        generated_at=datetime.now(timezone.utc),
    )
    db.add(report)
    db.commit()

    response = client.post(
        f"/api/admin/ai-reports/{report.id}/generate",
        headers=admin_ai_report_context["admin_headers"],
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Only PENDING AI reports can be generated."

def test_approve_and_generate_creates_draft_revision(
    admin_ai_report_context,
) -> None:
    db = admin_ai_report_context["db"]
    survey_response = (
        admin_ai_report_context["survey_response"]
    )
    admin = admin_ai_report_context["admin"]

    request_response = client.post(
        (
            "/api/ai-requests/from-response/"
            f"{survey_response.id}"
        ),
        headers=(
            admin_ai_report_context["user_headers"]
        ),
    )

    assert request_response.status_code == 201

    request_data = request_response.json()
    ai_request_id = uuid.UUID(request_data["id"])
    ai_report_id = uuid.UUID(
        request_data["ai_report_id"]
    )

    app.dependency_overrides[
        get_ai_approval_provider
    ] = lambda: SuccessfulAdminFakeProvider()

    try:
        response = client.post(
            (
                "/api/admin/ai-approvals/"
                f"{ai_request_id}/approve-and-generate"
            ),
            headers=(
                admin_ai_report_context[
                    "admin_headers"
                ]
            ),
        )
    finally:
        app.dependency_overrides.pop(
            get_ai_approval_provider,
            None,
        )

    assert response.status_code == 200

    data = response.json()

    assert (
        data["ai_request"]["status"]
        == AIRequestStatus.APPROVED.value
    )
    assert (
        data["ai_report"]["generation_status"]
        == AIReportGenerationStatus.GENERATED.value
    )
    assert (
        data["ai_report"]["original_result"]["format"]
        == "structured_care_report_v1"
    )

    db.expire_all()

    report = db.get(AIReport, ai_report_id)

    assert report is not None
    assert report.original_result is not None

    revisions = (
        db.query(ReportRevision)
        .filter(
            ReportRevision.ai_report_id
            == ai_report_id
        )
        .all()
    )

    assert len(revisions) == 1

    revision = revisions[0]

    assert (
        revision.review_status
        == ReportRevisionStatus.DRAFT.value
    )
    assert (
        revision.revised_result
        == report.original_result
    )
    assert revision.reviewed_by == admin.id
    assert revision.reviewed_at is not None
    assert revision.approved_by is None
    assert revision.approved_at is None

    approval_list_response = client.get(
        "/api/admin/ai-approvals",
        headers=(
            admin_ai_report_context["admin_headers"]
        ),
        params={
            "survey_response_id": str(
                survey_response.id
            )
        },
    )

    assert (
        approval_list_response.status_code
        == 200
    )

    approval_item = (
        approval_list_response.json()[0]
    )

    assert (
        approval_item["review_status"]
        == ReportRevisionStatus.DRAFT.value
    )
    assert (
        approval_item["latest_revision_id"]
        == str(revision.id)
    )
    assert approval_item["has_revision"] is True

    revision_audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action
            == (
                AuditLogAction
                .ADMIN_CREATED_REPORT_REVISION
                .value
            ),
            AuditLog.target_id == revision.id,
        )
        .first()
    )

    assert revision_audit_log is not None
    assert (
        revision_audit_log.actor_user_id
        == admin.id
    )
    assert (
        revision_audit_log.target_type
        == AuditTargetType.REPORT_REVISION.value
    )

    duplicate_response = client.post(
        (
            "/api/admin/ai-approvals/"
            f"{ai_request_id}/approve-and-generate"
        ),
        headers=(
            admin_ai_report_context["admin_headers"]
        ),
    )

    assert duplicate_response.status_code == 409

    db.expire_all()

    assert (
        db.query(ReportRevision)
        .filter(
            ReportRevision.ai_report_id
            == ai_report_id
        )
        .count()
        == 1
    )

def test_failed_generation_does_not_create_revision(
    admin_ai_report_context,
) -> None:
    db = admin_ai_report_context["db"]
    survey_response = (
        admin_ai_report_context["survey_response"]
    )

    request_response = client.post(
        (
            "/api/ai-requests/from-response/"
            f"{survey_response.id}"
        ),
        headers=(
            admin_ai_report_context["user_headers"]
        ),
    )

    assert request_response.status_code == 201

    request_data = request_response.json()
    ai_request_id = uuid.UUID(request_data["id"])
    ai_report_id = uuid.UUID(
        request_data["ai_report_id"]
    )

    app.dependency_overrides[
        get_ai_approval_provider
    ] = lambda: FailingAdminFakeProvider()

    try:
        response = client.post(
            (
                "/api/admin/ai-approvals/"
                f"{ai_request_id}/approve-and-generate"
            ),
            headers=(
                admin_ai_report_context[
                    "admin_headers"
                ]
            ),
        )
    finally:
        app.dependency_overrides.pop(
            get_ai_approval_provider,
            None,
        )

    assert response.status_code == 200

    data = response.json()

    assert (
        data["ai_report"]["generation_status"]
        == AIReportGenerationStatus.FAILED.value
    )
    assert (
        data["ai_report"]["original_result"]
        is None
    )

    db.expire_all()

    assert (
        db.query(ReportRevision)
        .filter(
            ReportRevision.ai_report_id
            == ai_report_id
        )
        .count()
        == 0
    )


def test_admin_can_delete_failed_ai_request_without_sensitive_audit_metadata(
    admin_ai_report_context,
) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    admin = admin_ai_report_context["admin"]

    report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="admin-fake-provider",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.FAILED.value,
        error_message="Provider failed with secret sk-test-sensitive.",
    )
    db.add(report)
    db.flush()
    ai_request = AIRequest(
        user_id=survey_response.user_id,
        survey_response_id=survey_response.id,
        ai_report_id=report.id,
        status=AIRequestStatus.APPROVED.value,
        approved_by=admin.id,
        approved_at=datetime.now(timezone.utc),
    )
    db.add(ai_request)
    db.commit()
    ai_request_id = ai_request.id
    ai_report_id = report.id

    delete_response = client.delete(
        f"/api/admin/ai-approvals/{ai_request_id}",
        headers=admin_ai_report_context["admin_headers"],
    )

    assert delete_response.status_code == 204

    db.expire_all()
    assert db.get(AIRequest, ai_request_id) is None
    assert db.get(AIReport, ai_report_id) is None

    audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action
            == AuditLogAction.ADMIN_DELETED_AI_REQUEST.value,
            AuditLog.target_id == ai_report_id,
        )
        .one()
    )
    assert audit_log.actor_user_id == admin.id
    assert audit_log.target_type == AuditTargetType.AI_REPORT.value
    assert audit_log.event_metadata == {
        "endpoint": "delete_failed_or_rejected_ai_request",
        "success": True,
        "status_before": AIReportGenerationStatus.FAILED.value,
        "status_after": "DELETED",
        "safe_failure_category": "generation_failed",
        "ai_request_id": str(ai_request_id),
        "ai_report_id": str(ai_report_id),
        "survey_response_id": str(survey_response.id),
    }
    assert "error_message" not in audit_log.event_metadata
    assert "original_result" not in audit_log.event_metadata


def test_ai_request_delete_requires_admin_and_failed_or_rejected_state(
    admin_ai_report_context,
) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]

    report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="placeholder",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.PENDING.value,
    )
    db.add(report)
    db.flush()
    ai_request = AIRequest(
        user_id=survey_response.user_id,
        survey_response_id=survey_response.id,
        ai_report_id=report.id,
        status=AIRequestStatus.REQUESTED.value,
    )
    db.add(ai_request)
    db.commit()
    ai_request_id = ai_request.id

    forbidden_response = client.delete(
        f"/api/admin/ai-approvals/{ai_request_id}",
        headers=admin_ai_report_context["user_headers"],
    )
    assert forbidden_response.status_code == 403

    conflict_response = client.delete(
        f"/api/admin/ai-approvals/{ai_request_id}",
        headers=admin_ai_report_context["admin_headers"],
    )
    assert conflict_response.status_code == 409
    assert conflict_response.json()["detail"] == (
        "Only failed or rejected AI requests can be deleted."
    )

    missing_response = client.delete(
        f"/api/admin/ai-approvals/{uuid.uuid4()}",
        headers=admin_ai_report_context["admin_headers"],
    )
    assert missing_response.status_code == 404


def test_admin_can_delete_rejected_request_but_not_approved_result(
    admin_ai_report_context,
) -> None:
    db = admin_ai_report_context["db"]
    survey_response = admin_ai_report_context["survey_response"]
    admin = admin_ai_report_context["admin"]

    rejected_report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="admin-fake-provider",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.GENERATED.value,
        original_result={"summary": "Internal draft."},
        generated_at=datetime.now(timezone.utc),
    )
    db.add(rejected_report)
    db.flush()
    rejected_request = AIRequest(
        user_id=survey_response.user_id,
        survey_response_id=survey_response.id,
        ai_report_id=rejected_report.id,
        status=AIRequestStatus.APPROVED.value,
        approved_by=admin.id,
        approved_at=datetime.now(timezone.utc),
    )
    rejected_revision = ReportRevision(
        ai_report_id=rejected_report.id,
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        revised_result={"summary": "Rejected internal draft."},
        review_status=ReportRevisionStatus.REJECTED.value,
        reviewed_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
    )
    db.add_all([rejected_request, rejected_revision])
    db.commit()
    rejected_request_id = rejected_request.id
    rejected_report_id = rejected_report.id
    rejected_revision_id = rejected_revision.id

    rejected_response = client.delete(
        f"/api/admin/ai-approvals/{rejected_request_id}",
        headers=admin_ai_report_context["admin_headers"],
    )
    assert rejected_response.status_code == 204
    db.expire_all()
    assert db.get(AIReport, rejected_report_id) is None
    assert db.get(ReportRevision, rejected_revision_id) is None

    approved_report = AIReport(
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        provider="admin-fake-provider",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.GENERATED.value,
        original_result={"summary": "Internal approved draft."},
        generated_at=datetime.now(timezone.utc),
    )
    db.add(approved_report)
    db.flush()
    approved_request = AIRequest(
        user_id=survey_response.user_id,
        survey_response_id=survey_response.id,
        ai_report_id=approved_report.id,
        status=AIRequestStatus.COMPLETED.value,
        approved_by=admin.id,
        approved_at=datetime.now(timezone.utc),
    )
    approved_revision = ReportRevision(
        ai_report_id=approved_report.id,
        survey_response_id=survey_response.id,
        user_id=survey_response.user_id,
        revised_result={"summary": "Approved result."},
        review_status=ReportRevisionStatus.APPROVED.value,
        reviewed_by=admin.id,
        reviewed_at=datetime.now(timezone.utc),
        approved_by=admin.id,
        approved_at=datetime.now(timezone.utc),
    )
    db.add_all([approved_request, approved_revision])
    db.commit()

    approved_response = client.delete(
        f"/api/admin/ai-approvals/{approved_request.id}",
        headers=admin_ai_report_context["admin_headers"],
    )
    assert approved_response.status_code == 409
    assert approved_response.json()["detail"] == (
        "Approved AI requests cannot be deleted."
    )
    assert db.get(AIReport, approved_report.id) is not None
    assert db.get(ReportRevision, approved_revision.id) is not None
