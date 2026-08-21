import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.audit_log import AuditLog, AuditLogAction
from app.models.patient import Patient
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.auth_service import AuthService
from app.services.ai_report_service import (
    AIReportService,
)

client = TestClient(app)


@pytest.fixture()
def ai_request_context():
    db = SessionLocal()
    owner_email = f"ai-request-owner-{uuid.uuid4()}@example.com"
    other_email = f"ai-request-other-{uuid.uuid4()}@example.com"
    user_email = f"ai-request-user-{uuid.uuid4()}@example.com"

    owner = User(
        email=owner_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    other_guardian = User(
        email=other_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )
    normal_user = User(
        email=user_email,
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.CAREGIVER.value,
    )
    survey = Survey(
        title=f"AI Request Test {uuid.uuid4()}",
        description="AI request test survey.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([owner, other_guardian, normal_user, survey])
        db.flush()

        patient = Patient(
            guardian_id=owner.id,
            name="AI Request Test Patient",
            profile={},
        )
        db.add(patient)
        db.flush()

        survey_response = SurveyResponse(
            user_id=owner.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={"mobility_level": "needs_support"},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.commit()
        db.refresh(survey_response)

        yield {
            "db": db,
            "owner": owner,
            "other_guardian": other_guardian,
            "normal_user": normal_user,
            "survey": survey,
            "patient": patient,
            "survey_response": survey_response,
            "owner_headers": {
                "Authorization": f"Bearer {create_access_token(owner.id)}"
            },
            "other_headers": {
                "Authorization": f"Bearer {create_access_token(other_guardian.id)}"
            },
            "user_headers": {
                "Authorization": f"Bearer {create_access_token(normal_user.id)}"
            },
        }
    finally:
        db.rollback()
        user_ids = [owner.id, other_guardian.id, normal_user.id]
        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_(user_ids)
            | AuditLog.target_user_id.in_(user_ids)
        ).delete(synchronize_session=False)
        db.query(AIRequest).filter(AIRequest.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(AIReport).filter(AIReport.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(SurveyResponse).filter(
            SurveyResponse.user_id.in_(user_ids)
        ).delete(synchronize_session=False)
        db.query(Patient).filter(Patient.guardian_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(User.id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_guardian_can_create_and_list_own_ai_request(ai_request_context) -> None:
    context = ai_request_context
    response = client.post(
        f"/api/ai-requests/from-response/{context['survey_response'].id}",
        headers=context["owner_headers"],
    )

    assert response.status_code == 201
    data = response.json()
    assert data["user_id"] == str(context["owner"].id)
    assert data["survey_response_id"] == str(context["survey_response"].id)
    assert data["status"] == AIRequestStatus.REQUESTED.value
    assert data["schedule_type_ids"] == ["comprehensive"]

    db = context["db"]
    db.expire_all()
    ai_request = db.query(AIRequest).filter(AIRequest.id == uuid.UUID(data["id"])).one()
    report = db.query(AIReport).filter(AIReport.id == ai_request.ai_report_id).one()
    assert report.generation_status == AIReportGenerationStatus.PENDING.value
    assert report.survey_response_id == context["survey_response"].id
    assert report.user_id == context["owner"].id

    list_response = client.get(
        "/api/ai-requests/me",
        headers=context["owner_headers"],
    )
    assert list_response.status_code == 200
    assert [item["id"] for item in list_response.json()] == [data["id"]]

    audit_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == AuditLogAction.USER_REQUESTED_AI_REPORT.value,
            AuditLog.target_id == report.id,
        )
        .first()
    )
    assert audit_log is not None
    assert audit_log.target_user_id == context["owner"].id
    assert "answers" not in str(audit_log.event_metadata)


def test_guardian_ai_request_normalizes_and_deduplicates_schedule_types(
    ai_request_context,
) -> None:
    context = ai_request_context
    url = f"/api/ai-requests/from-response/{context['survey_response'].id}"

    response = client.post(
        url,
        headers=context["owner_headers"],
        json={
            "schedule_type_ids": [
                "cognitive",
                "functional",
                "cognitive",
            ]
        },
    )

    assert response.status_code == 201
    assert response.json()[
        "schedule_type_ids"
    ] == [
        "comprehensive",
        "cognitive",
        "functional",
    ]

def test_guardian_ai_request_always_includes_comprehensive_type(
    ai_request_context,
) -> None:
    context = ai_request_context

    response = client.post(
        (
            "/api/ai-requests/"
            "from-response/"
            f"{context['survey_response'].id}"
        ),
        headers=(
            context[
                "owner_headers"
            ]
        ),
        json={
            "schedule_type_ids": [
                "cognitive",
            ]
        },
    )

    assert (
        response.status_code
        == 201
    )

    assert (
        response.json()[
            "schedule_type_ids"
        ]
        == [
            "comprehensive",
            "cognitive",
        ]
    )

def test_guardian_ai_request_rejects_unknown_schedule_type(
    ai_request_context,
) -> None:
    context = ai_request_context
    response = client.post(
        f"/api/ai-requests/from-response/{context['survey_response'].id}",
        headers=context["owner_headers"],
        json={"schedule_type_ids": ["unknown"]},
    )

    assert response.status_code == 422


def test_active_ai_request_blocks_duplicate(ai_request_context) -> None:
    context = ai_request_context
    url = f"/api/ai-requests/from-response/{context['survey_response'].id}"

    assert client.post(url, headers=context["owner_headers"]).status_code == 201
    duplicate = client.post(url, headers=context["owner_headers"])

    assert duplicate.status_code == 409
    assert "active AI generation request" in duplicate.json()["detail"]


def test_ai_request_hides_another_guardians_response(ai_request_context) -> None:
    context = ai_request_context
    response = client.post(
        f"/api/ai-requests/from-response/{context['survey_response'].id}",
        headers=context["other_headers"],
    )

    assert response.status_code == 404


def test_non_guardian_cannot_use_ai_request_endpoints(ai_request_context) -> None:
    context = ai_request_context
    create_response = client.post(
        f"/api/ai-requests/from-response/{context['survey_response'].id}",
        headers=context["user_headers"],
    )
    list_response = client.get(
        "/api/ai-requests/me",
        headers=context["user_headers"],
    )

    assert create_response.status_code == 403
    assert list_response.status_code == 403

def test_unexpected_ai_request_failure_is_safe_and_audited(
    ai_request_context,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    context = ai_request_context

    def raise_internal_error(
        *_args,
        **_kwargs,
    ):
        raise RuntimeError(
            "internal-secret-error-detail"
        )

    monkeypatch.setattr(
        AIReportService,
        "create_pending_report_from_response",
        staticmethod(
            raise_internal_error
        ),
    )

    response = client.post(
        (
            "/api/ai-requests/"
            "from-response/"
            f"{context['survey_response'].id}"
        ),
        headers=context["owner_headers"],
    )

    assert response.status_code == 500

    response_detail = (
        response.json()["detail"]
    )

    assert response_detail == (
        "AI 케어 스케줄 생성 요청을 "
        "처리하지 못했습니다. "
        "잠시 후 다시 시도해 주세요."
    )

    assert (
        "internal-secret-error-detail"
        not in response_detail
    )

    db = context["db"]
    db.expire_all()

    removed_operational_log = (
        db.query(AuditLog)
        .filter(
            AuditLog.action == "AI_GENERATION_FAILED",
            AuditLog.target_id
            == (
                context[
                    "survey_response"
                ].id
            ),
        )
        .order_by(
            AuditLog.created_at.desc()
        )
        .first()
    )

    assert removed_operational_log is None
