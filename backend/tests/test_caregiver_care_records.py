import uuid
from datetime import date, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.core.service_time import get_service_today
from app.db.session import SessionLocal
from app.main import app
from app.models.care_record import CareRecord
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


def build_record_payload(
    assignment_id: uuid.UUID,
    *,
    care_date: date,
    observation_memo: str = (
        "특이사항 없이 안정적인 상태였습니다."
    ),
) -> dict[str, Any]:
    return {
        "assignment_id": str(
            assignment_id
        ),
        "care_date": (
            care_date.isoformat()
        ),
        "checklist": {
            "physical-care": {
                "checked": True,
                "note": (
                    "세면과 착의를 "
                    "보조했습니다."
                ),
            },
            "meal-nutrition": {
                "checked": True,
                "note": (
                    "점심 식사량을 "
                    "확인했습니다."
                ),
            },
        },
        "observation": {
            "energy": "보통",
            "appetite": "좋음",
            "mood": "좋음",
            "communication": "보통",
            "bodyTemperature": "36.5",
        },
        "meals": {
            "점심 식사": {
                "intake": "75%",
                "water": "300ml",
                "memo": (
                    "특별한 거부 반응은 "
                    "없었습니다."
                ),
            },
        },
        "bowel_sleep": {
            "bowelCount": "1",
            "bowelType": "보통",
            "bowelIssue": False,
            "sleepHours": "7",
            "nightWake": "1",
            "sleepQuality": "보통",
        },
        "handover": {
            "observationMemo": (
                observation_memo
            ),
            "nextCareMemo": (
                "다음 방문 시 수분 "
                "섭취량을 확인해 주세요."
            ),
        },
    }


@pytest.fixture()
def care_record_context():
    db = SessionLocal()

    suffix = uuid.uuid4().hex

    guardian_email = (
        "care-record-guardian-"
        f"{suffix}@example.com"
    )
    caregiver_email = (
        "care-record-caregiver-"
        f"{suffix}@example.com"
    )
    other_caregiver_email = (
        "care-record-other-"
        f"{suffix}@example.com"
    )

    created_user_emails = [
        guardian_email,
        caregiver_email,
        other_caregiver_email,
    ]

    caregiver_ids: list[uuid.UUID] = []
    patient_ids: list[uuid.UUID] = []
    assignment_ids: list[uuid.UUID] = []

    guardian = User(
        email=guardian_email,
        name="돌봄 기록 보호자",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
    )

    caregiver_user = User(
        email=caregiver_email,
        name="돌봄 기록 간병인 계정",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.CAREGIVER.value,
    )

    other_caregiver_user = User(
        email=other_caregiver_email,
        name="다른 간병인 계정",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.CAREGIVER.value,
    )

    try:
        db.add_all(
            [
                guardian,
                caregiver_user,
                other_caregiver_user,
            ]
        )
        db.flush()

        caregiver = Caregiver(
            user_id=caregiver_user.id,
            name="돌봄 기록 담당 간병인",
            phone="010-1111-2222",
            services=[],
            service_regions=[],
            languages=["한국어"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            base_hourly_rate="20000.00",
            status=(
                CaregiverStatus.ACTIVE.value
            ),
            profile={},
        )

        other_caregiver = Caregiver(
            user_id=(
                other_caregiver_user.id
            ),
            name="다른 담당 간병인",
            phone="010-3333-4444",
            services=[],
            service_regions=[],
            languages=["한국어"],
            certifications=[],
            preferred_work_types=[],
            availability={},
            base_hourly_rate="21000.00",
            status=(
                CaregiverStatus.ACTIVE.value
            ),
            profile={},
        )

        db.add_all(
            [
                caregiver,
                other_caregiver,
            ]
        )
        db.flush()

        caregiver_ids.extend(
            [
                caregiver.id,
                other_caregiver.id,
            ]
        )

        active_patient = Patient(
            guardian_id=guardian.id,
            name="활성 배정 환자",
            gender="FEMALE",
            profile={},
        )

        accepted_patient = Patient(
            guardian_id=guardian.id,
            name="수락 상태 환자",
            gender="MALE",
            profile={},
        )

        other_patient = Patient(
            guardian_id=guardian.id,
            name="다른 간병인 환자",
            gender="FEMALE",
            profile={},
        )

        db.add_all(
            [
                active_patient,
                accepted_patient,
                other_patient,
            ]
        )
        db.flush()

        patient_ids.extend(
            [
                active_patient.id,
                accepted_patient.id,
                other_patient.id,
            ]
        )

        today = get_service_today()

        active_assignment = (
            CaregiverAssignment(
                patient_id=(
                    active_patient.id
                ),
                guardian_id=guardian.id,
                caregiver_id=caregiver.id,
                start_date=(
                    today
                    - timedelta(days=1)
                ),
                end_date=(
                    today
                    + timedelta(days=2)
                ),
                status=(
                    CaregiverAssignmentStatus
                    .ACTIVE.value
                ),
                memo="돌봄 기록 테스트",
            )
        )

        accepted_assignment = (
            CaregiverAssignment(
                patient_id=(
                    accepted_patient.id
                ),
                guardian_id=guardian.id,
                caregiver_id=caregiver.id,
                start_date=(
                    today
                    - timedelta(days=1)
                ),
                end_date=(
                    today
                    + timedelta(days=2)
                ),
                status=(
                    CaregiverAssignmentStatus
                    .ACCEPTED.value
                ),
                memo="수락 상태 테스트",
            )
        )

        other_assignment = (
            CaregiverAssignment(
                patient_id=(
                    other_patient.id
                ),
                guardian_id=guardian.id,
                caregiver_id=(
                    other_caregiver.id
                ),
                start_date=(
                    today
                    - timedelta(days=1)
                ),
                end_date=(
                    today
                    + timedelta(days=2)
                ),
                status=(
                    CaregiverAssignmentStatus
                    .ACTIVE.value
                ),
                memo="다른 간병인 테스트",
            )
        )

        db.add_all(
            [
                active_assignment,
                accepted_assignment,
                other_assignment,
            ]
        )
        db.commit()

        assignment_ids.extend(
            [
                active_assignment.id,
                accepted_assignment.id,
                other_assignment.id,
            ]
        )

        db.refresh(guardian)
        db.refresh(caregiver_user)
        db.refresh(
            other_caregiver_user
        )
        db.refresh(caregiver)
        db.refresh(other_caregiver)
        db.refresh(active_patient)
        db.refresh(accepted_patient)
        db.refresh(other_patient)
        db.refresh(active_assignment)
        db.refresh(accepted_assignment)
        db.refresh(other_assignment)

        yield {
            "today": today,
            "guardian": guardian,
            "caregiver": caregiver,
            "other_caregiver": (
                other_caregiver
            ),
            "active_patient": (
                active_patient
            ),
            "accepted_patient": (
                accepted_patient
            ),
            "other_patient": (
                other_patient
            ),
            "active_assignment": (
                active_assignment
            ),
            "accepted_assignment": (
                accepted_assignment
            ),
            "other_assignment": (
                other_assignment
            ),
            "caregiver_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(
                        caregiver_user.id
                    )}"
                )
            },
            "other_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(
                        other_caregiver_user.id
                    )}"
                )
            },
        }

    finally:
        db.rollback()

        if caregiver_ids:
            db.query(
                CareRecord
            ).filter(
                CareRecord.caregiver_id.in_(
                    caregiver_ids
                )
            ).delete(
                synchronize_session=False
            )

        if assignment_ids:
            db.query(
                CaregiverAssignment
            ).filter(
                CaregiverAssignment.id.in_(
                    assignment_ids
                )
            ).delete(
                synchronize_session=False
            )

        if patient_ids:
            db.query(
                Patient
            ).filter(
                Patient.id.in_(
                    patient_ids
                )
            ).delete(
                synchronize_session=False
            )

        if caregiver_ids:
            db.query(
                Caregiver
            ).filter(
                Caregiver.id.in_(
                    caregiver_ids
                )
            ).delete(
                synchronize_session=False
            )

        db.query(
            User
        ).filter(
            User.email.in_(
                created_user_emails
            )
        ).delete(
            synchronize_session=False
        )

        db.commit()
        db.close()


def test_active_assignment_record_upsert_and_read(
    care_record_context,
) -> None:
    context = care_record_context
    today = context["today"]

    assignment_id = (
        context[
            "active_assignment"
        ].id
    )

    daily_params = {
        "assignment_id": str(
            assignment_id
        ),
        "care_date": (
            today.isoformat()
        ),
    }

    # 아직 기록이 없는 날짜는 404를 반환합니다.
    missing_daily_response = (
        client.get(
            (
                "/api/caregivers/"
                "care-records/daily"
            ),
            headers=context[
                "caregiver_headers"
            ],
            params=daily_params,
        )
    )

    assert (
        missing_daily_response
        .status_code
        == 404
    ), missing_daily_response.json()

    assert (
        missing_daily_response
        .json()["detail"]
        == "Daily care record not found."
    )

    first_payload = (
        build_record_payload(
            assignment_id,
            care_date=today,
        )
    )

    first_response = client.put(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=context[
            "caregiver_headers"
        ],
        json=first_payload,
    )

    assert (
        first_response.status_code
        == 200
    ), first_response.json()

    first_record = (
        first_response.json()
    )

    record_id = first_record["id"]

    assert (
        first_record[
            "assignment_id"
        ]
        == str(assignment_id)
    )

    assert (
        first_record["patient_id"]
        == str(
            context[
                "active_patient"
            ].id
        )
    )

    assert (
        first_record["caregiver_id"]
        == str(
            context["caregiver"].id
        )
    )

    assert (
        first_record["care_date"]
        == today.isoformat()
    )

    assert (
        first_record["checklist"]
        == first_payload["checklist"]
    )

    # 저장한 일일 기록을 배정·날짜 기준으로 조회합니다.
    daily_response = client.get(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=context[
            "caregiver_headers"
        ],
        params=daily_params,
    )

    assert (
        daily_response.status_code
        == 200
    ), daily_response.json()

    assert (
        daily_response.json()["id"]
        == record_id
    )

    assert (
        daily_response.json()[
            "assignment_id"
        ]
        == str(assignment_id)
    )

    second_payload = (
        build_record_payload(
            assignment_id,
            care_date=today,
            observation_memo=(
                "수정된 관찰 내용입니다."
            ),
        )
    )

    second_payload[
        "checklist"
    ][
        "physical-care"
    ][
        "note"
    ] = "수정된 수행 내용입니다."

    second_response = client.put(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=context[
            "caregiver_headers"
        ],
        json=second_payload,
    )

    assert (
        second_response.status_code
        == 200
    ), second_response.json()

    updated_record = (
        second_response.json()
    )

    # 같은 배정·같은 날짜는 새 레코드가 아니라
    # 기존 레코드를 수정합니다.
    assert (
        updated_record["id"]
        == record_id
    )

    assert (
        updated_record[
            "handover"
        ][
            "observationMemo"
        ]
        == "수정된 관찰 내용입니다."
    )

    assert (
        updated_record[
            "checklist"
        ][
            "physical-care"
        ][
            "note"
        ]
        == "수정된 수행 내용입니다."
    )

    updated_daily_response = (
        client.get(
            (
                "/api/caregivers/"
                "care-records/daily"
            ),
            headers=context[
                "caregiver_headers"
            ],
            params=daily_params,
        )
    )

    assert (
        updated_daily_response
        .status_code
        == 200
    ), updated_daily_response.json()

    assert (
        updated_daily_response
        .json()[
            "handover"
        ][
            "observationMemo"
        ]
        == "수정된 관찰 내용입니다."
    )

    list_response = client.get(
        (
            "/api/caregivers/"
            "care-records"
        ),
        headers=context[
            "caregiver_headers"
        ],
        params={
            "patient_id": str(
                context[
                    "active_patient"
                ].id
            ),
        },
    )

    assert (
        list_response.status_code
        == 200
    ), list_response.json()

    records = list_response.json()

    assert len(records) == 1
    assert records[0]["id"] == record_id

    detail_response = client.get(
        (
            "/api/caregivers/"
            "care-records/"
            f"{record_id}"
        ),
        headers=context[
            "caregiver_headers"
        ],
    )

    assert (
        detail_response.status_code
        == 200
    ), detail_response.json()

    assert (
        detail_response.json()["id"]
        == record_id
    )


def test_rejects_invalid_assignment_and_dates(
    care_record_context,
) -> None:
    context = care_record_context
    today = context["today"]

    accepted_response = client.put(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=context[
            "caregiver_headers"
        ],
        json=build_record_payload(
            context[
                "accepted_assignment"
            ].id,
            care_date=today,
        ),
    )

    assert (
        accepted_response.status_code
        == 409
    ), accepted_response.json()

    assert (
        accepted_response.json()[
            "detail"
        ]
        == (
            "Care records can only be "
            "saved for active assignments."
        )
    )

    outside_period_response = (
        client.put(
            (
                "/api/caregivers/"
                "care-records/daily"
            ),
            headers=context[
                "caregiver_headers"
            ],
            json=build_record_payload(
                context[
                    "active_assignment"
                ].id,
                care_date=(
                    today
                    - timedelta(days=2)
                ),
            ),
        )
    )

    assert (
        outside_period_response
        .status_code
        == 409
    ), outside_period_response.json()

    assert (
        outside_period_response
        .json()["detail"]
        == (
            "Care date is outside the "
            "assignment period."
        )
    )

    future_response = client.put(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=context[
            "caregiver_headers"
        ],
        json=build_record_payload(
            context[
                "active_assignment"
            ].id,
            care_date=(
                today
                + timedelta(days=1)
            ),
        ),
    )

    assert (
        future_response.status_code
        == 422
    ), future_response.json()

    assert (
        future_response.json()[
            "detail"
        ]
        == (
            "Future care records cannot "
            "be saved."
        )
    )

    foreign_assignment_response = (
        client.put(
            (
                "/api/caregivers/"
                "care-records/daily"
            ),
            headers=context[
                "caregiver_headers"
            ],
            json=build_record_payload(
                context[
                    "other_assignment"
                ].id,
                care_date=today,
            ),
        )
    )

    assert (
        foreign_assignment_response
        .status_code
        == 404
    ), foreign_assignment_response.json()

    invalid_range_response = (
        client.get(
            (
                "/api/caregivers/"
                "care-records"
            ),
            headers=context[
                "caregiver_headers"
            ],
            params={
                "date_from": (
                    today.isoformat()
                ),
                "date_to": (
                    (
                        today
                        - timedelta(days=1)
                    ).isoformat()
                ),
            },
        )
    )

    assert (
        invalid_range_response
        .status_code
        == 422
    ), invalid_range_response.json()

    assert (
        invalid_range_response
        .json()["detail"]
        == (
            "date_to cannot be before "
            "date_from."
        )
    )


def test_caregivers_can_only_read_own_records(
    care_record_context,
) -> None:
    context = care_record_context
    today = context["today"]

    own_assignment_id = (
        context[
            "active_assignment"
        ].id
    )

    other_assignment_id = (
        context[
            "other_assignment"
        ].id
    )

    own_response = client.put(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=context[
            "caregiver_headers"
        ],
        json=build_record_payload(
            own_assignment_id,
            care_date=today,
        ),
    )

    assert (
        own_response.status_code
        == 200
    ), own_response.json()

    own_record_id = (
        own_response.json()["id"]
    )

    other_response = client.put(
        (
            "/api/caregivers/"
            "care-records/daily"
        ),
        headers=context[
            "other_headers"
        ],
        json=build_record_payload(
            other_assignment_id,
            care_date=today,
        ),
    )

    assert (
        other_response.status_code
        == 200
    ), other_response.json()

    other_record_id = (
        other_response.json()["id"]
    )

    # 다른 간병인의 배정으로 일일 기록을 조회할 수 없습니다.
    hidden_daily_response = (
        client.get(
            (
                "/api/caregivers/"
                "care-records/daily"
            ),
            headers=context[
                "caregiver_headers"
            ],
            params={
                "assignment_id": str(
                    other_assignment_id
                ),
                "care_date": (
                    today.isoformat()
                ),
            },
        )
    )

    assert (
        hidden_daily_response
        .status_code
        == 404
    ), hidden_daily_response.json()

    assert (
        hidden_daily_response
        .json()["detail"]
        == "Assignment not found."
    )

    own_list_response = client.get(
        (
            "/api/caregivers/"
            "care-records"
        ),
        headers=context[
            "caregiver_headers"
        ],
    )

    assert (
        own_list_response.status_code
        == 200
    ), own_list_response.json()

    own_record_ids = {
        item["id"]
        for item
        in own_list_response.json()
    }

    assert (
        own_record_id
        in own_record_ids
    )

    assert (
        other_record_id
        not in own_record_ids
    )

    hidden_detail_response = (
        client.get(
            (
                "/api/caregivers/"
                "care-records/"
                f"{other_record_id}"
            ),
            headers=context[
                "caregiver_headers"
            ],
        )
    )

    assert (
        hidden_detail_response
        .status_code
        == 404
    ), hidden_detail_response.json()

    assert (
        hidden_detail_response
        .json()["detail"]
        == "Care record not found."
    )

    other_list_response = client.get(
        (
            "/api/caregivers/"
            "care-records"
        ),
        headers=context[
            "other_headers"
        ],
    )

    assert (
        other_list_response.status_code
        == 200
    ), other_list_response.json()

    other_record_ids = {
        item["id"]
        for item
        in other_list_response.json()
    }

    assert (
        other_record_id
        in other_record_ids
    )

    assert (
        own_record_id
        not in other_record_ids
    )