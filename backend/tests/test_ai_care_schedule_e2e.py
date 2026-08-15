import copy
import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.api.endpoints.admin_ai_approvals import (
    get_ai_provider,
)
from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.ai_report import (
    AIReport,
    AIReportGenerationStatus,
)
from app.models.ai_request import (
    AIRequest,
    AIRequestStatus,
)
from app.models.audit_log import AuditLog
from app.models.notification import Notification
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
from app.services.auth_service import AuthService
from app.services.fake_ai_provider import (
    DevelopmentFakeAIProvider,
)


client = TestClient(app)


@pytest.fixture()
def ai_care_schedule_e2e_context():
    db = SessionLocal()

    guardian_email = (
        f"e2e-guardian-{uuid.uuid4()}@example.com"
    )
    other_guardian_email = (
        f"e2e-other-{uuid.uuid4()}@example.com"
    )
    admin_email = (
        f"e2e-admin-{uuid.uuid4()}@example.com"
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
    admin = User(
        email=admin_email,
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.ADMIN.value,
    )
    survey = Survey(
        title=f"E2E Care Schedule {uuid.uuid4()}",
        description=(
            "AI care schedule full-flow test survey."
        ),
        version=1,
        is_active=True,
    )

    try:
        db.add_all(
            [
                guardian,
                other_guardian,
                admin,
                survey,
            ]
        )
        db.flush()

        patient = Patient(
            guardian_id=guardian.id,
            name="E2E Test Patient",
            profile={},
        )
        db.add(patient)
        db.flush()

        question = SurveyQuestion(
            survey_id=survey.id,
            question_key="care_needed_reason",
            question_text="돌봄이 필요한 이유",
            question_type=(
                SurveyQuestionType.TEXTAREA.value
            ),
            is_required=True,
            display_order=1,
        )
        db.add(question)
        db.flush()

        survey_response = SurveyResponse(
            user_id=guardian.id,
            survey_id=survey.id,
            patient_id=patient.id,
            answers={
                "care_needed_reason": (
                    "일상생활과 복약 보조가 필요합니다."
                )
            },
            status=SurveyResponseStatus.SUBMITTED.value,
            submitted_at=datetime.now(timezone.utc),
        )
        db.add(survey_response)
        db.commit()

        db.refresh(guardian)
        db.refresh(other_guardian)
        db.refresh(admin)
        db.refresh(patient)
        db.refresh(survey_response)

        yield {
            "db": db,
            "guardian": guardian,
            "other_guardian": other_guardian,
            "admin": admin,
            "patient": patient,
            "survey": survey,
            "survey_response": survey_response,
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
            "admin_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(admin.id)}"
                )
            },
        }

    finally:
        app.dependency_overrides.pop(
            get_ai_provider,
            None,
        )

        db.rollback()

        user_ids = [
            guardian.id,
            other_guardian.id,
            admin.id,
        ]

        db.query(AuditLog).filter(
            AuditLog.actor_user_id.in_(user_ids)
            | AuditLog.target_user_id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.query(Notification).filter(
            Notification.user_id.in_(user_ids)
        ).delete(synchronize_session=False)

        db.query(ReportRevision).filter(
            ReportRevision.user_id.in_(user_ids)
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


def test_ai_care_schedule_full_flow(
    ai_care_schedule_e2e_context,
) -> None:
    db = ai_care_schedule_e2e_context["db"]
    guardian_headers = (
        ai_care_schedule_e2e_context[
            "guardian_headers"
        ]
    )
    admin_headers = (
        ai_care_schedule_e2e_context[
            "admin_headers"
        ]
    )
    other_guardian_headers = (
        ai_care_schedule_e2e_context[
            "other_guardian_headers"
        ]
    )
    patient = (
        ai_care_schedule_e2e_context["patient"]
    )
    survey_response = (
        ai_care_schedule_e2e_context[
            "survey_response"
        ]
    )

    # 1. 보호자가 AI 케어 스케줄 생성을 요청합니다.
    request_response = client.post(
        (
            "/api/ai-requests/from-response/"
            f"{survey_response.id}"
        ),
        headers=guardian_headers,
        json={
            "schedule_type_ids": [
                "cognitive",
                "functional",
            ]
        },
    )

    assert request_response.status_code == 201

    request_data = request_response.json()
    ai_request_id = uuid.UUID(request_data["id"])
    ai_report_id = uuid.UUID(
        request_data["ai_report_id"]
    )

    assert (
        request_data["status"]
        == AIRequestStatus.REQUESTED.value
    )
    assert request_data["schedule_type_ids"] == [
        "cognitive",
        "functional",
    ]

    approval_list_response = client.get(
        "/api/admin/ai-approvals",
        headers=admin_headers,
        params={"survey_response_id": str(survey_response.id)},
    )
    assert approval_list_response.status_code == 200
    assert approval_list_response.json()[0]["schedule_type_ids"] == [
        "cognitive",
        "functional",
    ]

    db.expire_all()

    pending_report = db.get(
        AIReport,
        ai_report_id,
    )

    assert pending_report is not None
    assert (
        pending_report.generation_status
        == AIReportGenerationStatus.PENDING.value
    )
    assert pending_report.prompt_input_summary is not None
    assert pending_report.prompt_input_summary[
        "schedule_type_ids"
    ] == [
        "cognitive",
        "functional",
    ]

    # 아직 승인되지 않았으므로 보호자 결과는 없습니다.
    before_generation_results = client.get(
        "/api/results/me",
        headers=guardian_headers,
    )

    assert before_generation_results.status_code == 200
    assert before_generation_results.json() == []

    # 2. 관리자가 1차 승인하고 AI를 생성합니다.
    app.dependency_overrides[
        get_ai_provider
    ] = lambda: DevelopmentFakeAIProvider()

    try:
        generate_response = client.post(
            (
                "/api/admin/ai-approvals/"
                f"{ai_request_id}/approve-and-generate"
            ),
            headers=admin_headers,
        )
    finally:
        app.dependency_overrides.pop(
            get_ai_provider,
            None,
        )

    assert generate_response.status_code == 200

    generate_data = generate_response.json()

    assert (
        generate_data["ai_request"]["status"]
        == AIRequestStatus.APPROVED.value
    )
    assert generate_data["ai_request"][
        "schedule_type_ids"
    ] == [
        "cognitive",
        "functional",
    ]
    assert (
        generate_data["ai_report"][
            "generation_status"
        ]
        == AIReportGenerationStatus.GENERATED.value
    )

    db.expire_all()

    report = db.get(
        AIReport,
        ai_report_id,
    )

    assert report is not None
    assert report.original_result is not None
    assert report.prompt_input_summary is not None
    assert report.prompt_input_summary[
        "schedule_type_ids"
    ] == [
        "cognitive",
        "functional",
    ]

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

    # 3. 관리자가 수정 내용을 임시 저장합니다.
    draft_result = copy.deepcopy(
        revision.revised_result
    )
    draft_result["vipPlan"]["subtitle"] = (
        "관리자가 임시 저장한 돌봄 계획"
    )

    save_response = client.patch(
        (
            "/api/admin/report-revisions/"
            f"{revision.id}"
        ),
        headers=admin_headers,
        json={
            "revised_result": draft_result,
            "revision_note": "임시 저장된 검토 내용",
        },
    )

    assert save_response.status_code == 200

    saved_data = save_response.json()

    assert (
        saved_data["review_status"]
        == ReportRevisionStatus.DRAFT.value
    )
    assert (
        saved_data["revised_result"]
        == draft_result
    )
    assert (
        saved_data["revision_note"]
        == "임시 저장된 검토 내용"
    )

    # 임시 저장 상태에서는 보호자에게 공개되지 않습니다.
    draft_results = client.get(
        "/api/results/me",
        headers=guardian_headers,
    )

    assert draft_results.status_code == 200
    assert draft_results.json() == []

    # 4. 관리자가 최종 수정 내용과 함께 검토 완료합니다.
    final_result = copy.deepcopy(draft_result)
    final_result["weeklySchedule"][0][
        "tasks"
    ][0]["title"] = (
        "관리자가 최종 검토한 아침 돌봄"
    )

    review_response = client.patch(
        (
            "/api/admin/report-revisions/"
            f"{revision.id}"
        ),
        headers=admin_headers,
        json={
            "revised_result": final_result,
            "revision_note": (
                "관리자 최종 검토 완료"
            ),
            "review_status": (
                ReportRevisionStatus.REVISED.value
            ),
        },
    )

    assert review_response.status_code == 200

    reviewed_data = review_response.json()

    assert (
        reviewed_data["review_status"]
        == ReportRevisionStatus.REVISED.value
    )
    assert (
        reviewed_data["revised_result"]
        == final_result
    )

    # 검토 완료만으로는 아직 보호자에게 공개되지 않습니다.
    revised_results = client.get(
        "/api/results/me",
        headers=guardian_headers,
    )

    assert revised_results.status_code == 200
    assert revised_results.json() == []

    revised_detail = client.get(
        f"/api/results/{revision.id}",
        headers=guardian_headers,
    )

    assert revised_detail.status_code == 404

    # 5. 관리자가 최종 승인합니다.
    approval_response = client.post(
        (
            "/api/admin/report-revisions/"
            f"{revision.id}/approve"
        ),
        headers=admin_headers,
    )

    assert approval_response.status_code == 200

    approved_data = approval_response.json()

    assert (
        approved_data["review_status"]
        == ReportRevisionStatus.APPROVED.value
    )
    assert (
        approved_data["revised_result"]
        == final_result
    )
    assert approved_data["approved_at"] is not None

    # 6. 보호자의 AI 요청도 완료 상태가 됩니다.
    my_requests_response = client.get(
        "/api/ai-requests/me",
        headers=guardian_headers,
    )

    assert my_requests_response.status_code == 200

    matching_requests = [
        item
        for item in my_requests_response.json()
        if item["id"] == str(ai_request_id)
    ]

    assert len(matching_requests) == 1
    assert (
        matching_requests[0]["status"]
        == AIRequestStatus.COMPLETED.value
    )

    # 7. 보호자에게 최종 수정 결과만 공개됩니다.
    result_list_response = client.get(
        "/api/results/me",
        headers=guardian_headers,
    )

    assert result_list_response.status_code == 200

    results = result_list_response.json()

    assert len(results) == 1

    result_item = results[0]

    assert result_item["id"] == str(revision.id)
    assert result_item["patient_id"] == str(patient.id)
    assert (
        result_item["patient_name"]
        == patient.name
    )
    assert result_item["result"] == final_result
    assert (
        result_item["result"]
        != report.original_result
    )
    assert result_item["approved_at"] is not None
    assert "original_result" not in result_item
    assert "revised_result" not in result_item

    result_detail_response = client.get(
        f"/api/results/{revision.id}",
        headers=guardian_headers,
    )

    assert result_detail_response.status_code == 200
    assert (
        result_detail_response.json()["result"]
        == final_result
    )

    # 다른 보호자는 이 결과를 열람할 수 없습니다.
    other_guardian_response = client.get(
        f"/api/results/{revision.id}",
        headers=other_guardian_headers,
    )

    assert other_guardian_response.status_code == 404
