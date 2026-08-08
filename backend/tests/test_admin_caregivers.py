import uuid
from datetime import (
    date,
    datetime,
    timedelta,
    timezone,
)

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.patient import Patient
from app.models.report_revision import ReportRevision, ReportRevisionStatus
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.models.audit_log import (
    AuditActorRole,
    AuditLog,
    AuditLogAction,
    AuditRiskLevel,
)
from app.services.auth_service import AuthService

client = TestClient(app)


@pytest.fixture()
def admin_caregiver_context():
    db = SessionLocal()
    admin_email = f"admin-caregiver-admin-{uuid.uuid4()}@example.com"
    guardian_email = f"admin-caregiver-guardian-{uuid.uuid4()}@example.com"
    caregiver_name = f"AdminCare {str(uuid.uuid4())[:8]}"

    admin = User(
        email=admin_email,
        name="Admin User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.ADMIN.value,
    )
    guardian = User(
        email=guardian_email,
        name="Guardian User",
        password_hash=AuthService.hash_password("test-password-123"),
        role=UserRole.GUARDIAN.value,
    )

    try:
        db.add_all([admin, guardian])
        db.flush()
        patient = Patient(
            guardian_id=guardian.id,
            name="Assignment Patient",
            gender="FEMALE",
            profile={},
        )
        caregiver = Caregiver(
            name=caregiver_name,
            phone="010-1111-2222",
            services=["mobility"],
            service_regions=["seoul"],
            languages=["ko"],
            certifications=["caregiver"],
            preferred_work_types=["weekday"],
            availability={},
            profile={"admin_note": "safe admin detail only"},
        )
        replacement_caregiver = Caregiver(
            name=f"ReplacementCare {str(uuid.uuid4())[:8]}",
            phone="010-3333-4444",
            services=["personal_care"],
            service_regions=["busan"],
            languages=["ko"],
            certifications=["caregiver"],
            preferred_work_types=["weekend"],
            availability={},
            profile={"admin_note": "replacement caregiver"},
        )
        db.add_all([patient, caregiver, replacement_caregiver])
        db.flush()
        survey = Survey(
            title=f"Admin Caregiver Survey {uuid.uuid4()}",
            version=1,
            is_active=True,
        )
        db.add(survey)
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
            provider="fake",
            prompt_version="care_report_v1",
            original_result={"weeklySchedule": [], "vipPlan": {}},
            generation_status=AIReportGenerationStatus.GENERATED.value,
            generated_at=datetime.now(timezone.utc),
        )
        db.add(report)
        db.flush()
        approved_revision = ReportRevision(
            ai_report_id=report.id,
            survey_response_id=survey_response.id,
            user_id=guardian.id,
            revised_result={"weeklySchedule": [], "vipPlan": {}},
            review_status=ReportRevisionStatus.APPROVED.value,
            reviewed_by=admin.id,
            approved_by=admin.id,
            reviewed_at=datetime.now(timezone.utc),
            approved_at=datetime.now(timezone.utc),
        )
        db.add(approved_revision)
        db.flush()
        assignment_start_date = (
            date.today()
            + timedelta(days=1)
        )

        assignment_end_date = (
            assignment_start_date
            + timedelta(days=7)
        )

        assignment = CaregiverAssignment(
            patient_id=patient.id,
            report_revision_id=(
                approved_revision.id
            ),
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            hourly_rate="23000.00",
            start_date=(
                assignment_start_date
            ),
            end_date=(
                assignment_end_date
            ),
            status=(
                CaregiverAssignmentStatus
                .REQUESTED.value
            ),
            requested_by=guardian.id,
        )
        db.add(assignment)
        db.commit()
        db.refresh(admin)
        db.refresh(guardian)
        db.refresh(patient)
        db.refresh(caregiver)
        db.refresh(replacement_caregiver)
        db.refresh(assignment)

        yield {
            "admin": admin,
            "guardian": guardian,
            "patient": patient,
            "caregiver": caregiver,
            "replacement_caregiver": replacement_caregiver,
            "assignment": assignment,
            "approved_revision": approved_revision,
            "caregiver_name": caregiver_name,
            "admin_headers": {"Authorization": f"Bearer {create_access_token(admin.id)}"},
            "guardian_headers": {"Authorization": f"Bearer {create_access_token(guardian.id)}"},
        }
    finally:
        db.rollback()
        db.query(AuditLog).filter(
            (AuditLog.actor_user_id == admin.id)
            | (AuditLog.target_user_id == guardian.id)
        ).delete(synchronize_session=False)
        db.query(CaregiverAssignment).filter(
            CaregiverAssignment.guardian_id == guardian.id
        ).delete(synchronize_session=False)
        db.query(ReportRevision).filter(ReportRevision.ai_report_id == report.id).delete()
        db.query(AIReport).filter(AIReport.id == report.id).delete()
        db.query(SurveyResponse).filter(SurveyResponse.id == survey_response.id).delete()
        db.query(Patient).filter(Patient.guardian_id == guardian.id).delete(
            synchronize_session=False
        )
        db.query(Caregiver).filter(
            Caregiver.id.in_([caregiver.id, replacement_caregiver.id])
        ).delete(synchronize_session=False)
        db.query(Survey).filter(Survey.id == survey.id).delete()
        db.query(User).filter(User.email.in_([admin_email, guardian_email])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_admin_can_list_and_update_caregivers(admin_caregiver_context) -> None:
    list_response = client.get(
        "/api/admin/caregivers",
        headers=admin_caregiver_context["admin_headers"],
        params={"search": admin_caregiver_context["caregiver_name"]},
    )

    assert list_response.status_code == 200
    caregivers = list_response.json()
    assert len(caregivers) == 1
    assert caregivers[0]["id"] == str(admin_caregiver_context["caregiver"].id)
    assert caregivers[0]["phone"] == "010-1111-2222"

    update_response = client.patch(
        f"/api/admin/caregivers/{admin_caregiver_context['caregiver'].id}",
        headers=admin_caregiver_context["admin_headers"],
        json={
            "introduction": "Updated by admin.",
            "services": ["mobility", "personal_care"],
            "base_hourly_rate": "23000.00",
        },
    )

    assert update_response.status_code == 200
    updated = update_response.json()
    assert updated["introduction"] == "Updated by admin."
    assert updated["services"] == ["mobility", "personal_care"]
    assert updated["base_hourly_rate"] == "23000.00"

def test_admin_can_get_assignment_with_related_names(
    admin_caregiver_context,
) -> None:
    response = client.get(
        (
            "/api/admin/caregiver-assignments/"
            f"{admin_caregiver_context['assignment'].id}"
        ),
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
    )

    assert response.status_code == 200

    assignment = response.json()

    assert (
        assignment["patient_name"]
        == admin_caregiver_context[
            "patient"
        ].name
    )
    assert (
        assignment["patient_gender"]
        == admin_caregiver_context[
            "patient"
        ].gender
    )
    assert (
        assignment["guardian_name"]
        == admin_caregiver_context[
            "guardian"
        ].name
    )
    assert (
        assignment["caregiver_name"]
        == admin_caregiver_context[
            "caregiver"
        ].name
    )

def test_admin_can_list_assignments(
    admin_caregiver_context,
) -> None:
    response = client.get(
        "/api/admin/"
        "caregiver-assignments",
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
        params={
            "status": "REQUESTED",
        },
    )

    assert response.status_code == 200

    assignment = next(
        item
        for item in response.json()
        if item["id"]
        == str(
            admin_caregiver_context[
                "assignment"
            ].id
        )
    )

    assert (
        assignment["status"]
        == CaregiverAssignmentStatus
        .REQUESTED.value
    )
    assert (
        assignment["patient_name"]
        == admin_caregiver_context[
            "patient"
        ].name
    )
    assert (
        assignment["guardian_name"]
        == admin_caregiver_context[
            "guardian"
        ].name
    )
    assert (
        assignment["caregiver_name"]
        == admin_caregiver_context[
            "caregiver"
        ].name
    )


def test_admin_can_force_cancel_requested_assignment(
    admin_caregiver_context,
) -> None:
    assignment = (
        admin_caregiver_context[
            "assignment"
        ]
    )

    response = client.patch(
        (
            "/api/admin/"
            "caregiver-assignments/"
            f"{assignment.id}/cancel"
        ),
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
    )

    assert response.status_code == 200

    cancelled = response.json()

    assert (
        cancelled["status"]
        == CaregiverAssignmentStatus
        .CANCELLED.value
    )
    assert (
        cancelled["cancelled_by"]
        == str(
            admin_caregiver_context[
                "admin"
            ].id
        )
    )
    assert (
        cancelled["cancelled_at"]
        is not None
    )
    assert (
        cancelled["patient_name"]
        == admin_caregiver_context[
            "patient"
        ].name
    )
    assert (
        cancelled["guardian_name"]
        == admin_caregiver_context[
            "guardian"
        ].name
    )
    assert (
        cancelled["caregiver_name"]
        == admin_caregiver_context[
            "caregiver"
        ].name
    )

def test_admin_can_force_cancel_completion_pending_assignment_with_audit(
    admin_caregiver_context,
) -> None:
    assignment_id = (
        admin_caregiver_context[
            "assignment"
        ].id
    )

    patient_id = (
        admin_caregiver_context[
            "patient"
        ].id
    )

    requested_at = datetime.now(
        timezone.utc
    )

    setup_db = SessionLocal()

    try:
        assignment = setup_db.get(
            CaregiverAssignment,
            assignment_id,
        )

        patient = setup_db.get(
            Patient,
            patient_id,
        )

        assert assignment is not None
        assert patient is not None

        assignment.status = (
            CaregiverAssignmentStatus
            .ACTIVE.value
        )

        assignment.caregiver_completion_requested_at = (
            requested_at
        )

        patient.care_status = (
            "ACTIVE"
        )

        setup_db.commit()

    finally:
        setup_db.close()

    response = client.patch(
        (
            "/api/admin/"
            "caregiver-assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
    )

    assert response.status_code == 200

    data = response.json()

    assert (
        data["status"]
        == CaregiverAssignmentStatus
        .CANCELLED.value
    )

    assert (
        data["cancelled_by"]
        == str(
            admin_caregiver_context[
                "admin"
            ].id
        )
    )

    assert (
        data[
            "caregiver_completion_requested_at"
        ]
        is not None
    )

    verification_db = SessionLocal()

    try:
        log = (
            verification_db
            .query(AuditLog)
            .filter(
                AuditLog.actor_user_id
                == admin_caregiver_context[
                    "admin"
                ].id,

                AuditLog.target_id
                == assignment_id,

                AuditLog.action
                == (
                    AuditLogAction
                    .CAREGIVER_ASSIGNMENT_CANCELLED
                    .value
                ),
            )
            .order_by(
                AuditLog.created_at.desc()
            )
            .first()
        )

        assert log is not None

        assert (
            log.actor_role
            == AuditActorRole.ADMIN.value
        )

        assert (
            log.risk_level
            == AuditRiskLevel.HIGH.value
        )

        assert (
            log.requires_review
            is True
        )

        assert (
            log.event_metadata[
                "forced_by_admin"
            ]
            is True
        )

        assert (
            log.event_metadata[
                "completion_pending"
            ]
            is True
        )

        assert (
            log.event_metadata[
                "completion_requested_at"
            ]
            == requested_at.isoformat()
        )

    finally:
        verification_db.close()
        
def test_admin_force_cancellation_resets_accepted_patient_status(
    admin_caregiver_context,
) -> None:
    assignment_id = (
        admin_caregiver_context[
            "assignment"
        ].id
    )
    patient_id = (
        admin_caregiver_context[
            "patient"
        ].id
    )

    setup_db = SessionLocal()

    try:
        assignment = setup_db.get(
            CaregiverAssignment,
            assignment_id,
        )
        patient = setup_db.get(
            Patient,
            patient_id,
        )

        assert assignment is not None
        assert patient is not None

        assignment.status = (
            CaregiverAssignmentStatus
            .ACCEPTED.value
        )
        patient.care_status = (
            "ASSIGNED"
        )

        setup_db.commit()

    finally:
        setup_db.close()

    response = client.patch(
        (
            "/api/admin/"
            "caregiver-assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
    )

    assert response.status_code == 200
    assert (
        response.json()["status"]
        == CaregiverAssignmentStatus
        .CANCELLED.value
    )

    verification_db = SessionLocal()

    try:
        patient = verification_db.get(
            Patient,
            patient_id,
        )

        assert patient is not None
        assert (
            patient.care_status
            == "REGISTERED"
        )

    finally:
        verification_db.close()

@pytest.mark.parametrize(
    "assignment_status",
    [
        CaregiverAssignmentStatus
        .REJECTED.value,

        CaregiverAssignmentStatus
        .CANCELLED.value,

        CaregiverAssignmentStatus
        .COMPLETED.value,
    ],
)
def test_admin_cannot_force_cancel_terminal_assignment(
    admin_caregiver_context,
    assignment_status: str,
) -> None:
    assignment_id = (
        admin_caregiver_context[
            "assignment"
        ].id
    )

    setup_db = SessionLocal()

    try:
        assignment = setup_db.get(
            CaregiverAssignment,
            assignment_id,
        )

        assert assignment is not None

        assignment.status = (
            assignment_status
        )

        setup_db.commit()

    finally:
        setup_db.close()

    response = client.patch(
        (
            "/api/admin/"
            "caregiver-assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
    )

    assert response.status_code == 409

def test_admin_cannot_modify_assignment_contract(
    admin_caregiver_context,
) -> None:
    assignment = (
        admin_caregiver_context[
            "assignment"
        ]
    )

    response = client.patch(
        (
            "/api/admin/"
            "caregiver-assignments/"
            f"{assignment.id}"
        ),
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
        json={
            "caregiver_id": str(
                admin_caregiver_context[
                    "replacement_caregiver"
                ].id
            ),
            "hourly_rate": (
                "99999.00"
            ),
            "start_date": (
                "2026-08-01"
            ),
            "end_date": (
                "2026-08-31"
            ),
            "memo": (
                "관리자 임의 수정"
            ),
        },
    )

    assert response.status_code == 405

    verification_db = SessionLocal()

    try:
        stored_assignment = (
            verification_db.get(
                CaregiverAssignment,
                assignment.id,
            )
        )

        assert (
            stored_assignment
            is not None
        )

        assert (
            stored_assignment
            .caregiver_id
            == assignment.caregiver_id
        )
        assert (
            str(
                stored_assignment
                .hourly_rate
            )
            != "99999.00"
        )
        assert (
            stored_assignment.memo
            != "관리자 임의 수정"
        )

    finally:
        verification_db.close()

def test_admin_cannot_create_assignment_contract(
    admin_caregiver_context,
) -> None:
    response = client.post(
        "/api/admin/"
        "caregiver-assignments",
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
        json={
            "patient_id": str(
                admin_caregiver_context[
                    "patient"
                ].id
            ),
            "report_revision_id": str(
                admin_caregiver_context[
                    "approved_revision"
                ].id
            ),
            "caregiver_id": str(
                admin_caregiver_context[
                    "replacement_caregiver"
                ].id
            ),
            "hourly_rate": (
                "25000.00"
            ),
            "start_date": (
                "2026-08-01"
            ),
            "end_date": (
                "2026-08-31"
            ),
        },
    )

    assert response.status_code == 405

def test_non_admin_cannot_access_admin_caregiver_endpoints(admin_caregiver_context) -> None:
    response = client.get(
        "/api/admin/caregivers",
        headers=admin_caregiver_context["guardian_headers"],
    )

    assert response.status_code == 403
