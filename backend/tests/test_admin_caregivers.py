import uuid
from datetime import date, datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.db.session import SessionLocal
from app.main import app
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.patient import Patient
from app.models.report_revision import ReportRevision, ReportRevisionStatus
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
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
        assignment = CaregiverAssignment(
            patient_id=patient.id,
            report_revision_id=approved_revision.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            status="REQUESTED",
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

def test_admin_can_list_and_update_assignments(admin_caregiver_context) -> None:
    list_response = client.get(
        "/api/admin/caregiver-assignments",
        headers=admin_caregiver_context["admin_headers"],
        params={"status": "REQUESTED"},
    )

    assert list_response.status_code == 200
    listed_assignment = next(
        assignment
        for assignment in list_response.json()
        if assignment["id"] == str(admin_caregiver_context["assignment"].id)
    )
    assert listed_assignment["patient_gender"] == "FEMALE"

    update_response = client.patch(
        f"/api/admin/caregiver-assignments/{admin_caregiver_context['assignment'].id}",
        headers=admin_caregiver_context["admin_headers"],
        json={
            "hourly_rate": "24000.00",
            "caregiver_id": str(admin_caregiver_context["replacement_caregiver"].id),
            "start_date": "2026-07-10",
            "end_date": "2026-07-31",
        },
    )

    assert update_response.status_code == 200
    updated = update_response.json()
    assert updated["status"] == "REQUESTED"
    assert updated["hourly_rate"] == "24000.00"
    assert updated["caregiver_id"] == str(admin_caregiver_context["replacement_caregiver"].id)
    assert updated["start_date"] == "2026-07-10"
    assert updated["end_date"] == "2026-07-31"
    assert updated["approved_by"] is None
    assert updated["approved_at"] is None
    assert (
        updated["patient_name"]
        == admin_caregiver_context[
            "patient"
        ].name
    )
    assert (
        updated["guardian_name"]
        == admin_caregiver_context[
            "guardian"
        ].name
    )
    assert (
        updated["caregiver_name"]
        == admin_caregiver_context[
            "replacement_caregiver"
        ].name
    )


def test_admin_cannot_accept_requested_assignment(admin_caregiver_context) -> None:
    response = client.patch(
        f"/api/admin/caregiver-assignments/{admin_caregiver_context['assignment'].id}",
        headers=admin_caregiver_context["admin_headers"],
        json={"status": "ACCEPTED"},
    )

    assert response.status_code == 400
    assert "REQUESTED to ACCEPTED" in response.json()["detail"]


def test_admin_can_activate_accepted_assignment(
    admin_caregiver_context,
) -> None:
    today = date.today()
    start_date = today - timedelta(days=1)
    end_date = today + timedelta(days=7)

    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            admin_caregiver_context["assignment"].id,
        )

        assert assignment is not None

        assignment.status = "ACCEPTED"
        assignment.start_date = start_date
        assignment.end_date = end_date

        db.commit()

    finally:
        db.close()

    response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{admin_caregiver_context['assignment'].id}"
        ),
        headers=(
            admin_caregiver_context["admin_headers"]
        ),
        json={
            "status": "ACTIVE",
        },
    )

    assert response.status_code == 200

    updated = response.json()

    assert updated["status"] == "ACTIVE"
    assert (
        updated["start_date"]
        == start_date.isoformat()
    )
    assert (
        updated["end_date"]
        == end_date.isoformat()
    )
    assert (
        updated["approved_by"]
        == str(
            admin_caregiver_context["admin"].id
        )
    )
    assert updated["approved_at"] is not None


def test_admin_cannot_activate_assignment_before_start_date(
    admin_caregiver_context,
) -> None:
    today = date.today()
    start_date = today + timedelta(days=1)
    end_date = today + timedelta(days=7)

    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            admin_caregiver_context["assignment"].id,
        )

        assert assignment is not None

        assignment.status = "ACCEPTED"
        assignment.start_date = start_date
        assignment.end_date = end_date

        db.commit()

    finally:
        db.close()

    response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{admin_caregiver_context['assignment'].id}"
        ),
        headers=(
            admin_caregiver_context["admin_headers"]
        ),
        json={
            "status": "ACTIVE",
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "ACTIVE assignments require today's date "
        "to be within the assignment period."
    )

def test_admin_cannot_activate_assignment_after_end_date(
    admin_caregiver_context,
) -> None:
    today = date.today()
    start_date = today - timedelta(days=7)
    end_date = today - timedelta(days=1)

    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            admin_caregiver_context["assignment"].id,
        )

        assert assignment is not None

        assignment.status = "ACCEPTED"
        assignment.start_date = start_date
        assignment.end_date = end_date

        db.commit()

    finally:
        db.close()

    response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{admin_caregiver_context['assignment'].id}"
        ),
        headers=(
            admin_caregiver_context["admin_headers"]
        ),
        json={
            "status": "ACTIVE",
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "ACTIVE assignments require today's date "
        "to be within the assignment period."
    )
def test_admin_cannot_complete_assignment_before_end_date(
    admin_caregiver_context,
) -> None:
    today = date.today()
    start_date = today - timedelta(days=7)
    end_date = today + timedelta(days=1)

    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            admin_caregiver_context["assignment"].id,
        )
        patient = db.get(
            Patient,
            admin_caregiver_context["patient"].id,
        )

        assert assignment is not None
        assert patient is not None

        assignment.status = "ACTIVE"
        assignment.start_date = start_date
        assignment.end_date = end_date
        patient.care_status = "ACTIVE"

        db.commit()

    finally:
        db.close()

    response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{admin_caregiver_context['assignment'].id}"
        ),
        headers=(
            admin_caregiver_context["admin_headers"]
        ),
        json={
            "status": "COMPLETED",
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "COMPLETED assignments require the end date "
        "to be today or earlier."
    )

    verification_db = SessionLocal()

    try:
        assignment = verification_db.get(
            CaregiverAssignment,
            admin_caregiver_context["assignment"].id,
        )
        patient = verification_db.get(
            Patient,
            admin_caregiver_context["patient"].id,
        )

        assert assignment is not None
        assert patient is not None
        assert assignment.status == "ACTIVE"
        assert patient.care_status == "ACTIVE"

    finally:
        verification_db.close()

def test_admin_can_complete_assignment_on_end_date(
    admin_caregiver_context,
) -> None:
    today = date.today()
    start_date = today - timedelta(days=7)
    end_date = today

    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            admin_caregiver_context["assignment"].id,
        )
        patient = db.get(
            Patient,
            admin_caregiver_context["patient"].id,
        )

        assert assignment is not None
        assert patient is not None

        assignment.status = "ACTIVE"
        assignment.start_date = start_date
        assignment.end_date = end_date
        patient.care_status = "ACTIVE"

        db.commit()

    finally:
        db.close()

    response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{admin_caregiver_context['assignment'].id}"
        ),
        headers=(
            admin_caregiver_context["admin_headers"]
        ),
        json={
            "status": "COMPLETED",
        },
    )

    assert response.status_code == 200

    updated = response.json()

    assert updated["status"] == "COMPLETED"
    assert (
        updated["start_date"]
        == start_date.isoformat()
    )
    assert (
        updated["end_date"]
        == end_date.isoformat()
    )

    verification_db = SessionLocal()

    try:
        patient = verification_db.get(
            Patient,
            admin_caregiver_context["patient"].id,
        )

        assert patient is not None
        assert patient.care_status == "REGISTERED"

    finally:
        verification_db.close()

def test_admin_cannot_move_active_assignment_outside_today(
    admin_caregiver_context,
) -> None:
    today = date.today()

    db = SessionLocal()

    try:
        assignment = db.get(
            CaregiverAssignment,
            admin_caregiver_context["assignment"].id,
        )

        assert assignment is not None

        assignment.status = "ACTIVE"
        assignment.start_date = (
            today - timedelta(days=1)
        )
        assignment.end_date = (
            today + timedelta(days=7)
        )

        db.commit()

    finally:
        db.close()

    response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{admin_caregiver_context['assignment'].id}"
        ),
        headers=(
            admin_caregiver_context["admin_headers"]
        ),
        json={
            "start_date": (
                today + timedelta(days=1)
            ).isoformat(),
            "end_date": (
                today + timedelta(days=7)
            ).isoformat(),
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "ACTIVE assignments require today's date "
        "to be within the assignment period."
    )
    
def test_admin_can_create_assignment_for_existing_patient(admin_caregiver_context) -> None:
    response = client.post(
        "/api/admin/caregiver-assignments",
        headers=admin_caregiver_context["admin_headers"],
        json={
            "patient_id": str(admin_caregiver_context["patient"].id),
            "report_revision_id": str(
                admin_caregiver_context["approved_revision"].id
            ),
            "caregiver_id": str(
                admin_caregiver_context["replacement_caregiver"].id
            ),
            "hourly_rate": "25000.00",
            "start_date": "2026-08-01",
            "end_date": "2026-08-31",
            "memo": "Admin created assignment.",
        },
    )

    assert response.status_code == 201
    created = response.json()
    assert created["patient_id"] == str(admin_caregiver_context["patient"].id)
    assert created["report_revision_id"] == str(
        admin_caregiver_context["approved_revision"].id
    )
    assert created["guardian_id"] == str(admin_caregiver_context["guardian"].id)
    assert created["caregiver_id"] == str(
        admin_caregiver_context["replacement_caregiver"].id
    )
    assert created["start_date"] == "2026-08-01"
    assert created["end_date"] == "2026-08-31"
    assert created["requested_by"] == str(admin_caregiver_context["admin"].id)
    assert created["status"] == "REQUESTED"
    assert (
        created["patient_name"]
        == admin_caregiver_context[
            "patient"
        ].name
    )
    assert (
        created["guardian_name"]
        == admin_caregiver_context[
            "guardian"
        ].name
    )
    assert (
        created["guardian_name"]
        != admin_caregiver_context[
            "admin"
        ].name
    )
    assert (
        created["caregiver_name"]
        == admin_caregiver_context[
            "replacement_caregiver"
        ].name
    )


def test_admin_rejects_assignment_end_date_before_start_date(
    admin_caregiver_context,
) -> None:
    assignment_id = (
        admin_caregiver_context[
            "assignment"
        ].id
    )

    response = client.patch(
        (
            "/api/admin/caregiver-assignments/"
            f"{assignment_id}"
        ),
        headers=(
            admin_caregiver_context[
                "admin_headers"
            ]
        ),
        json={
            "hourly_rate": "99999.00",
            "start_date": "2026-08-31",
            "end_date": "2026-08-01",
        },
    )

    assert response.status_code == 400
    assert response.json()["detail"] == (
        "Assignment end date cannot be "
        "before start date."
    )

    verification_db = SessionLocal()

    try:
        assignment = verification_db.get(
            CaregiverAssignment,
            assignment_id,
        )

        assert assignment is not None

        # 실패 요청의 다른 필드도 반영되지 않아야 합니다.
        assert (
            str(assignment.hourly_rate)
            != "99999.00"
        )
        assert assignment.start_date is None
        assert assignment.end_date is None

    finally:
        verification_db.close()


def test_non_admin_cannot_access_admin_caregiver_endpoints(admin_caregiver_context) -> None:
    response = client.get(
        "/api/admin/caregivers",
        headers=admin_caregiver_context["guardian_headers"],
    )

    assert response.status_code == 403
