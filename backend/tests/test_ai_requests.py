import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import IntegrityError

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.ai_request import AIRequest, AIRequestStatus
from app.models.audit_log import AuditLog
from app.models.survey import (
    Survey,
    SurveyResponse,
    SurveyResponseStatus,
)
from app.models.user import User, UserRole
from app.services.auth_service import AuthService


client = TestClient(app)


@pytest.fixture()
def ai_request_context():
    db = SessionLocal()

    owner = User(
        email=f"ai-request-owner-{uuid.uuid4()}@example.com",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.USER.value,
    )
    other_user = User(
        email=f"ai-request-other-{uuid.uuid4()}@example.com",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.USER.value,
    )
    survey = Survey(
        title=f"AI Request Test {uuid.uuid4()}",
        description="AI request test survey.",
        version=1,
        is_active=True,
    )

    try:
        db.add_all([owner, other_user, survey])
        db.flush()

        survey_response = SurveyResponse(
            user_id=owner.id,
            survey_id=survey.id,
            answers={"mobility_level": "needs_support"},
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.commit()

        db.refresh(owner)
        db.refresh(other_user)
        db.refresh(survey_response)

        yield {
            "db": db,
            "owner": owner,
            "other_user": other_user,
            "survey": survey,
            "survey_response": survey_response,
            "owner_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(owner.id)}"
                )
            },
            "other_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(other_user.id)}"
                )
            },
        }

    finally:
        db.rollback()

        user_ids = [owner.id, other_user.id]

        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_(user_ids)
            | AuditLog.target_user_id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.query(AIRequest).filter(
            AIRequest.user_id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.query(AIReport).filter(
            AIReport.user_id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.query(SurveyResponse).filter(
            SurveyResponse.user_id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.query(Survey).filter(
            Survey.id == survey.id
        ).delete(synchronize_session=False)

        db.query(User).filter(
            User.id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_create_ai_request_links_report_and_blocks_duplicate(
    ai_request_context,
) -> None:
    db = ai_request_context["db"]
    survey_response = ai_request_context["survey_response"]

    response = client.post(
        f"/api/ai-requests/from-response/{survey_response.id}",
        headers=ai_request_context["owner_headers"],
    )

    assert response.status_code == 201

    db.expire_all()

    ai_request = (
        db.query(AIRequest)
        .filter(
            AIRequest.survey_response_id == survey_response.id,
        )
        .one()
    )

    report = (
        db.query(AIReport)
        .filter(AIReport.id == ai_request.ai_report_id)
        .one()
    )

    assert ai_request.ai_report_id == report.id
    assert ai_request.status == AIRequestStatus.REQUESTED.value
    assert report.survey_response_id == survey_response.id
    assert report.user_id == ai_request_context["owner"].id

    duplicate_response = client.post(
        f"/api/ai-requests/from-response/{survey_response.id}",
        headers=ai_request_context["owner_headers"],
    )

    assert duplicate_response.status_code == 409


def test_ai_request_rejects_another_users_response(
    ai_request_context,
) -> None:
    survey_response = ai_request_context["survey_response"]

    response = client.post(
        f"/api/ai-requests/from-response/{survey_response.id}",
        headers=ai_request_context["other_headers"],
    )

    assert response.status_code == 404


def test_database_blocks_duplicate_requested_rows(
    ai_request_context,
) -> None:
    db = ai_request_context["db"]
    owner = ai_request_context["owner"]
    survey_response = ai_request_context["survey_response"]

    response = client.post(
        f"/api/ai-requests/from-response/{survey_response.id}",
        headers=ai_request_context["owner_headers"],
    )

    assert response.status_code == 201

    second_report = AIReport(
        survey_response_id=survey_response.id,
        user_id=owner.id,
        provider="placeholder",
        prompt_version="care_report_v1",
        generation_status=AIReportGenerationStatus.PENDING.value,
    )
    db.add(second_report)
    db.flush()

    duplicate_request = AIRequest(
        user_id=owner.id,
        survey_response_id=survey_response.id,
        ai_report_id=second_report.id,
        status=AIRequestStatus.REQUESTED.value,
    )
    db.add(duplicate_request)

    with pytest.raises(IntegrityError):
        db.commit()

    db.rollback()