import uuid

import pytest
from fastapi.testclient import (
    TestClient,
)

from app.core.security import (
    create_access_token,
)
from app.db.session import SessionLocal
from app.main import app
from app.models.audit_log import AuditLog
from app.models.patient import Patient
from app.models.patient_registration_draft import (
    PatientRegistrationDraft,
)
from app.models.survey import (
    Survey,
    SurveyQuestion,
    SurveyQuestionType,
    SurveyResponse,
)
from app.models.user import (
    User,
    UserRole,
)
from app.services.auth_service import (
    AuthService,
)


client = TestClient(app)


@pytest.fixture()
def draft_context():
    db = SessionLocal()

    suffix = uuid.uuid4().hex

    guardian_a_email = (
        "draft-guardian-a-"
        f"{suffix}@example.com"
    )

    guardian_b_email = (
        "draft-guardian-b-"
        f"{suffix}@example.com"
    )

    caregiver_email = (
        "draft-caregiver-"
        f"{suffix}@example.com"
    )

    guardian_a = User(
        email=guardian_a_email,
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
    )

    guardian_b = User(
        email=guardian_b_email,
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
    )

    caregiver = User(
        email=caregiver_email,
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.CAREGIVER.value,
    )

    survey = Survey(
        title=(
            "Patient Registration "
            f"Draft Test {suffix}"
        ),
        description=(
            "Patient registration "
            "draft test survey."
        ),
        version=1,
        is_active=True,
    )

    try:
        db.add_all(
            [
                guardian_a,
                guardian_b,
                caregiver,
                survey,
            ]
        )

        db.flush()

        question = SurveyQuestion(
            survey_id=survey.id,
            question_key=(
                "required_text"
            ),
            question_text=(
                "Required text"
            ),
            question_type=(
                SurveyQuestionType
                .TEXT.value
            ),
            is_required=True,
            display_order=1,
        )

        db.add(question)
        db.commit()

        db.refresh(guardian_a)
        db.refresh(guardian_b)
        db.refresh(caregiver)
        db.refresh(survey)

        yield {
            "guardian_a": guardian_a,
            "guardian_b": guardian_b,
            "caregiver": caregiver,
            "survey": survey,
            "guardian_a_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(guardian_a.id)}"
                )
            },
            "guardian_b_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(guardian_b.id)}"
                )
            },
            "caregiver_headers": {
                "Authorization": (
                    f"Bearer {create_access_token(caregiver.id)}"
                )
            },
        }

    finally:
        db.rollback()

        user_ids = [
            guardian_a.id,
            guardian_b.id,
            caregiver.id,
        ]

        db.query(AuditLog).filter(
            (
                AuditLog.actor_user_id
                .in_(user_ids)
            )
            | (
                AuditLog.target_user_id
                .in_(user_ids)
            )
        ).delete(
            synchronize_session=False
        )

        db.query(
            SurveyResponse
        ).filter(
            SurveyResponse.survey_id
            == survey.id
        ).delete(
            synchronize_session=False
        )

        db.query(
            PatientRegistrationDraft
        ).filter(
            PatientRegistrationDraft
            .guardian_id
            .in_(
                [
                    guardian_a.id,
                    guardian_b.id,
                ]
            )
        ).delete(
            synchronize_session=False
        )

        db.query(Patient).filter(
            Patient.guardian_id.in_(
                [
                    guardian_a.id,
                    guardian_b.id,
                ]
            )
        ).delete(
            synchronize_session=False
        )

        db.query(
            SurveyQuestion
        ).filter(
            SurveyQuestion.survey_id
            == survey.id
        ).delete(
            synchronize_session=False
        )

        db.query(Survey).filter(
            Survey.id == survey.id
        ).delete(
            synchronize_session=False
        )

        db.query(User).filter(
            User.email.in_(
                [
                    guardian_a_email,
                    guardian_b_email,
                    caregiver_email,
                ]
            )
        ).delete(
            synchronize_session=False
        )

        db.commit()
        db.close()


def build_draft_payload(
    context,
    *,
    current_step: int = 2,
):
    return {
        "survey_id": str(
            context["survey"].id
        ),
        "form_data": {
            "name": "",
            "birthDate": "",
            "gender": "남",
            "safetyDevices": [],
            "adl": {
                "식사": "독립",
                "목욕/세면": "부분 보조",
            },
            "iadl": {
                "전화 사용": "독립",
                "장보기": "완전 보조",
            },
        },
        "current_step": current_step,
    }


def test_guardian_can_save_partial_draft(
    draft_context,
) -> None:
    payload = build_draft_payload(
        draft_context
    )

    response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=payload,
    )

    assert response.status_code == 200

    saved = response.json()

    assert saved["guardian_id"] == str(
        draft_context[
            "guardian_a"
        ].id
    )

    assert (
        saved["form_data"]
        == payload["form_data"]
    )

    assert saved["current_step"] == 2


def test_put_updates_same_guardian_draft(
    draft_context,
) -> None:
    first_payload = build_draft_payload(
        draft_context,
        current_step=1,
    )

    first_response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=first_payload,
    )

    second_payload = (
        build_draft_payload(
            draft_context,
            current_step=5,
        )
    )

    second_payload[
        "form_data"
    ][
        "name"
    ] = "수정된 임시 환자"

    second_response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=second_payload,
    )

    assert (
        first_response.status_code
        == 200
    )

    assert (
        second_response.status_code
        == 200
    )

    assert (
        first_response.json()["id"]
        == second_response.json()["id"]
    )

    assert (
        second_response.json()[
            "current_step"
        ]
        == 5
    )

    db = SessionLocal()

    try:
        count = (
            db.query(
                PatientRegistrationDraft
            )
            .filter(
                PatientRegistrationDraft
                .guardian_id
                == draft_context[
                    "guardian_a"
                ].id
            )
            .count()
        )

        assert count == 1

    finally:
        db.close()


def test_other_guardian_cannot_read_or_delete_draft(
    draft_context,
) -> None:
    save_response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=build_draft_payload(
            draft_context
        ),
    )

    assert save_response.status_code == 200

    other_get_response = client.get(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_b_headers"
        ],
    )

    assert (
        other_get_response.status_code
        == 404
    )

    other_delete_response = (
        client.delete(
            (
                "/api/"
                "patient-registration-"
                "drafts/me"
            ),
            headers=draft_context[
                "guardian_b_headers"
            ],
        )
    )

    assert (
        other_delete_response
        .status_code
        == 404
    )

    owner_get_response = client.get(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
    )

    assert (
        owner_get_response.status_code
        == 200
    )


@pytest.mark.parametrize(
    "current_step",
    [-1, 8],
)
def test_current_step_range_is_validated(
    draft_context,
    current_step: int,
) -> None:
    response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=build_draft_payload(
            draft_context,
            current_step=current_step,
        ),
    )

    assert response.status_code == 422


def test_guardian_id_cannot_be_supplied(
    draft_context,
) -> None:
    payload = build_draft_payload(
        draft_context
    )

    payload["guardian_id"] = str(
        uuid.uuid4()
    )

    response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=payload,
    )

    assert response.status_code == 422


def test_form_data_size_is_limited(
    draft_context,
) -> None:
    payload = build_draft_payload(
        draft_context
    )

    payload["form_data"] = {
        "largeText": (
            "가" * 200_001
        )
    }

    response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=payload,
    )

    assert response.status_code == 422


def test_nested_values_are_preserved(
    draft_context,
) -> None:
    payload = build_draft_payload(
        draft_context,
        current_step=6,
    )

    payload["form_data"].update(
        {
            "workDays": [
                "월",
                "수",
                "금",
            ],
            "riskBehaviors": [
                "배회",
                "반복 질문",
            ],
            "medicationTime": [
                "아침",
                "저녁",
            ],
        }
    )

    save_response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=payload,
    )

    assert save_response.status_code == 200

    get_response = client.get(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
    )

    assert get_response.status_code == 200

    restored = get_response.json()

    assert (
        restored["form_data"]
        == payload["form_data"]
    )

    assert restored["current_step"] == 6


def test_caregiver_cannot_use_draft_api(
    draft_context,
) -> None:
    response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "caregiver_headers"
        ],
        json=build_draft_payload(
            draft_context
        ),
    )

    assert response.status_code == 403


def test_guardian_can_delete_draft(
    draft_context,
) -> None:
    save_response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
        json=build_draft_payload(
            draft_context
        ),
    )

    assert save_response.status_code == 200

    delete_response = client.delete(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
    )

    assert delete_response.status_code == 204

    get_response = client.get(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=draft_context[
            "guardian_a_headers"
        ],
    )

    assert get_response.status_code == 404


def test_completed_registration_flow_deletes_draft(
    draft_context,
) -> None:
    headers = draft_context[
        "guardian_a_headers"
    ]

    draft_response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=headers,
        json=build_draft_payload(
            draft_context
        ),
    )

    assert draft_response.status_code == 200

    patient_response = client.post(
        "/api/patients/",
        headers=headers,
        json={
            "name": "등록 완료 환자",
            "gender": "FEMALE",
            "profile": {
                "name": "등록 완료 환자"
            },
        },
    )

    assert patient_response.status_code == 201

    patient_id = (
        patient_response.json()["id"]
    )

    survey_response = client.post(
        "/api/survey-responses",
        headers=headers,
        json={
            "survey_id": str(
                draft_context[
                    "survey"
                ].id
            ),
            "patient_id": patient_id,
            "answers": {
                "required_text": (
                    "정상 제출"
                )
            },
        },
    )

    assert survey_response.status_code == 201

    delete_response = client.delete(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=headers,
    )

    assert delete_response.status_code == 204

    missing_response = client.get(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=headers,
    )

    assert missing_response.status_code == 404


def test_failed_registration_keeps_draft(
    draft_context,
) -> None:
    headers = draft_context[
        "guardian_a_headers"
    ]

    save_response = client.put(
        (
            "/api/"
            "patient-registration-drafts/"
            "me"
        ),
        headers=headers,
        json=build_draft_payload(
            draft_context
        ),
    )

    assert save_response.status_code == 200

    failed_patient_response = (
        client.post(
            "/api/patients/",
            headers=headers,
            json={
                "profile": {
                    "name": ""
                }
            },
        )
    )

    assert (
        failed_patient_response
        .status_code
        == 422
    )

    remaining_draft_response = (
        client.get(
            (
                "/api/"
                "patient-registration-"
                "drafts/me"
            ),
            headers=headers,
        )
    )

    assert (
        remaining_draft_response
        .status_code
        == 200
    )