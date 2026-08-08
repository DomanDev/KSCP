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
from app.models.caregiver import (
    Caregiver,
    CaregiverStatus,
)
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.patient import Patient
from app.models.user import User, UserRole
from app.services.auth_service import AuthService


client = TestClient(app)


@pytest.fixture()
def guardian_cancellation_context():
    db = SessionLocal()

    guardian = User(
        email=(
            "cancel-guardian-"
            f"{uuid.uuid4()}@example.com"
        ),
        name="Cancellation Guardian",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
    )

    other_guardian = User(
        email=(
            "cancel-other-"
            f"{uuid.uuid4()}@example.com"
        ),
        name="Other Guardian",
        password_hash=AuthService.hash_password(
            "test-password-123"
        ),
        role=UserRole.GUARDIAN.value,
    )

    try:
        db.add_all(
            [
                guardian,
                other_guardian,
            ]
        )
        db.flush()

        patient = Patient(
            guardian_id=guardian.id,
            name="Cancellation Patient",
            care_status="REGISTERED",
            profile={},
        )

        caregiver = Caregiver(
            name="Cancellation Caregiver",
            services=["personal_care"],
            service_regions=["seoul"],
            languages=["ko"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            status=CaregiverStatus.ACTIVE.value,
            profile={},
        )

        db.add_all(
            [
                patient,
                caregiver,
            ]
        )
        db.flush()

        assignment = CaregiverAssignment(
            patient_id=patient.id,
            guardian_id=guardian.id,
            caregiver_id=caregiver.id,
            status=(
                CaregiverAssignmentStatus
                .REQUESTED.value
            ),
            requested_by=guardian.id,
            start_date=(
                date.today()
                - timedelta(days=1)
            ),
            end_date=(
                date.today()
                + timedelta(days=7)
            ),
        )

        db.add(assignment)
        db.commit()

        db.refresh(guardian)
        db.refresh(other_guardian)
        db.refresh(patient)
        db.refresh(caregiver)
        db.refresh(assignment)

        yield {
            "guardian": guardian,
            "other_guardian": other_guardian,
            "patient": patient,
            "caregiver": caregiver,
            "assignment": assignment,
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
        }

    finally:
        db.rollback()

        db.query(CaregiverAssignment).filter(
            CaregiverAssignment.guardian_id
            == guardian.id
        ).delete(synchronize_session=False)

        db.query(Patient).filter(
            Patient.guardian_id == guardian.id
        ).delete(synchronize_session=False)

        db.query(Caregiver).filter(
            Caregiver.id == caregiver.id
        ).delete(synchronize_session=False)

        db.query(User).filter(
            User.id.in_(
                [
                    guardian.id,
                    other_guardian.id,
                ]
            )
        ).delete(synchronize_session=False)

        db.commit()
        db.close()


def test_guardian_can_cancel_requested_assignment_with_hydrated_response(
    guardian_cancellation_context,
) -> None:
    assignment = (
        guardian_cancellation_context["assignment"]
    )
    guardian = (
        guardian_cancellation_context["guardian"]
    )
    patient = (
        guardian_cancellation_context["patient"]
    )
    caregiver = (
        guardian_cancellation_context["caregiver"]
    )

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment.id}/cancel"
        ),
        headers=(
            guardian_cancellation_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 200

    data = response.json()

    assert (
        data["status"]
        == CaregiverAssignmentStatus.CANCELLED.value
    )
    assert data["patient_name"] == patient.name
    assert data["guardian_name"] == guardian.name
    assert data["caregiver_name"] == caregiver.name
    assert data["cancelled_by"] == str(guardian.id)
    assert data["cancelled_at"] is not None


@pytest.mark.parametrize(
    ("assignment_status", "patient_status"),
    [
        (
            CaregiverAssignmentStatus
            .ACCEPTED.value,
            "ASSIGNED",
        ),
        (
            CaregiverAssignmentStatus
            .ACTIVE.value,
            "ACTIVE",
        ),
    ],
)
def test_confirmed_assignment_cancellation_resets_patient_status(
    guardian_cancellation_context,
    assignment_status: str,
    patient_status: str,
) -> None:
    assignment_id = (
        guardian_cancellation_context[
            "assignment"
        ].id
    )
    patient_id = (
        guardian_cancellation_context["patient"].id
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

        assignment.status = assignment_status
        patient.care_status = patient_status

        setup_db.commit()

    finally:
        setup_db.close()

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=(
            guardian_cancellation_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 200
    assert (
        response.json()["status"]
        == CaregiverAssignmentStatus.CANCELLED.value
    )

    verification_db = SessionLocal()

    try:
        patient = verification_db.get(
            Patient,
            patient_id,
        )

        assert patient is not None
        assert patient.care_status == "REGISTERED"

    finally:
        verification_db.close()


@pytest.mark.parametrize(
    "assignment_status",
    [
        CaregiverAssignmentStatus.REJECTED.value,
        CaregiverAssignmentStatus.CANCELLED.value,
        CaregiverAssignmentStatus.COMPLETED.value,
    ],
)
def test_guardian_cannot_cancel_terminal_assignment(
    guardian_cancellation_context,
    assignment_status: str,
) -> None:
    assignment_id = (
        guardian_cancellation_context[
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

        assignment.status = assignment_status
        setup_db.commit()

    finally:
        setup_db.close()

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=(
            guardian_cancellation_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 409
    assert response.json()["detail"] == (
        "Only REQUESTED, ACCEPTED, or ACTIVE "
        "assignments can be cancelled."
    )

    verification_db = SessionLocal()

    try:
        assignment = verification_db.get(
            CaregiverAssignment,
            assignment_id,
        )

        assert assignment is not None
        assert assignment.status == assignment_status

    finally:
        verification_db.close()


def test_other_guardian_cannot_cancel_assignment(
    guardian_cancellation_context,
) -> None:
    assignment = (
        guardian_cancellation_context["assignment"]
    )

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment.id}/cancel"
        ),
        headers=(
            guardian_cancellation_context[
                "other_guardian_headers"
            ]
        ),
    )

    assert response.status_code == 404
    assert (
        response.json()["detail"]
        == "Assignment not found."
    )

def test_guardian_cannot_cancel_after_completion_request(
    guardian_cancellation_context,
) -> None:
    assignment_id = (
        guardian_cancellation_context[
            "assignment"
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
            guardian_cancellation_context[
                "patient"
            ].id,
        )

        assert assignment is not None
        assert patient is not None

        assignment.status = (
            CaregiverAssignmentStatus
            .ACTIVE.value
        )

        assignment.caregiver_completion_requested_at = (
            datetime.now(
                timezone.utc
            )
        )

        patient.care_status = (
            "ACTIVE"
        )

        setup_db.commit()

    finally:
        setup_db.close()

    response = client.patch(
        (
            "/api/caregivers/assignments/"
            f"{assignment_id}/cancel"
        ),
        headers=(
            guardian_cancellation_context[
                "guardian_headers"
            ]
        ),
    )

    assert response.status_code == 409

    assert (
        response.json()["detail"]
        == (
            "Guardian cannot cancel an "
            "assignment after care "
            "completion has been requested."
        )
    )

    verification_db = SessionLocal()

    try:
        assignment = (
            verification_db.get(
                CaregiverAssignment,
                assignment_id,
            )
        )

        assert assignment is not None

        assert (
            assignment.status
            == CaregiverAssignmentStatus
            .ACTIVE.value
        )

        assert (
            assignment
            .caregiver_completion_requested_at
            is not None
        )

        assert (
            assignment.cancelled_by
            is None
        )

        assert (
            assignment.cancelled_at
            is None
        )

    finally:
        verification_db.close()