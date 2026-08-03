import uuid
from datetime import (
    datetime,
    timezone,
)

import pytest
from fastapi.testclient import (
    TestClient,
)

from app.core.security import (
    create_access_token,
)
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
from app.models.audit_log import (
    AuditLog,
    AuditLogAction,
)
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
from app.models.user import (
    User,
    UserRole,
)
from app.services.auth_service import (
    AuthService,
)
from app.services.survey_service import (
    SurveyService,
)


client = TestClient(app)


def valid_profile(
    *,
    name: str,
) -> dict:
    return {
        "name": name,
        "birthDate": "05/12/1955",
        "gender": "여",
        "relation": "자녀",
        "diagnosis": "고혈압",
        "diseasePrecaution": (
            "갑자기 일어나지 않도록 "
            "도와주세요."
        ),
        "primaryGuardianName": (
            "홍보호"
        ),
        "primaryGuardianPhone": (
            "010-1234-5678"
        ),
        "address": (
            "서울특별시 강남구"
        ),
        "safetyDevices": [
            "화장실 안전바"
        ],
        "cognitiveStatus": "정상",
        "consciousness": "명료",
        "mobilityType": "독립 보행",
        "mealType": "일반식",
        "foodPreference": "저염식",
        "unexpectedManual": "없음",
        "emergencyHospital": (
            "테스트병원"
        ),
        "emergencyDecision": (
            "간병인 판단"
        ),
        "workType": "방문형",
        "adl": {
            "식사": "독립",
        },
        "iadl": {
            "전화 사용": "독립",
        },
        "specialNote": "",
        "guardianRequest": "",
    }


def valid_answers() -> dict:
    return {
        "diagnosis": "고혈압",
        "workType": "방문형",
        "specialNote": "",
    }


@pytest.fixture()
def survey_edit_context():
    db = SessionLocal()

    suffix = uuid.uuid4().hex

    guardian_a_email = (
        f"survey-edit-a-{suffix}"
        "@example.com"
    )

    guardian_b_email = (
        f"survey-edit-b-{suffix}"
        "@example.com"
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

    survey = Survey(
        title=(
            "Survey Edit Test "
            f"{suffix}"
        ),
        description=(
            "Survey edit test."
        ),
        version=1,
        is_active=True,
    )

    try:
        db.add_all(
            [
                guardian_a,
                guardian_b,
                survey,
            ]
        )

        db.flush()

        questions = [
            SurveyQuestion(
                survey_id=survey.id,
                question_key=(
                    "diagnosis"
                ),
                question_text=(
                    "Diagnosis"
                ),
                question_type=(
                    SurveyQuestionType
                    .TEXTAREA.value
                ),
                is_required=True,
                display_order=1,
            ),
            SurveyQuestion(
                survey_id=survey.id,
                question_key=(
                    "workType"
                ),
                question_text=(
                    "Work type"
                ),
                question_type=(
                    SurveyQuestionType
                    .TEXTAREA.value
                ),
                is_required=True,
                display_order=2,
            ),
            SurveyQuestion(
                survey_id=survey.id,
                question_key=(
                    "specialNote"
                ),
                question_text=(
                    "Special note"
                ),
                question_type=(
                    SurveyQuestionType
                    .TEXTAREA.value
                ),
                is_required=False,
                display_order=3,
            ),
        ]

        patient_a = Patient(
            guardian_id=guardian_a.id,
            name="환자 A",
            birth_date=(
                datetime(
                    1955,
                    5,
                    12,
                ).date()
            ),
            gender="여",
            relation="자녀",
            diagnosis="고혈압",
            cognitive_status="NORMAL",
            mobility_status=(
                "INDEPENDENT"
            ),
            address=(
                "서울특별시 강남구"
            ),
            memo=None,
            profile=valid_profile(
                name="환자 A"
            ),
        )

        patient_b = Patient(
            guardian_id=guardian_b.id,
            name="환자 B",
            birth_date=(
                datetime(
                    1950,
                    1,
                    1,
                ).date()
            ),
            gender="남",
            relation="자녀",
            diagnosis="당뇨",
            cognitive_status="NORMAL",
            mobility_status=(
                "INDEPENDENT"
            ),
            address=(
                "서울특별시 서초구"
            ),
            memo=None,
            profile=valid_profile(
                name="환자 B"
            ),
        )

        db.add_all(
            questions
            + [
                patient_a,
                patient_b,
            ]
        )

        db.flush()

        response_a = SurveyResponse(
            user_id=guardian_a.id,
            survey_id=survey.id,
            patient_id=patient_a.id,
            answers=valid_answers(),
            status=(
                SurveyResponseStatus
                .SUBMITTED.value
            ),
            submitted_at=(
                datetime.now(
                    timezone.utc
                )
            ),
        )

        response_b = SurveyResponse(
            user_id=guardian_b.id,
            survey_id=survey.id,
            patient_id=patient_b.id,
            answers=valid_answers(),
            status=(
                SurveyResponseStatus
                .SUBMITTED.value
            ),
            submitted_at=(
                datetime.now(
                    timezone.utc
                )
            ),
        )

        db.add_all(
            [
                response_a,
                response_b,
            ]
        )

        db.commit()

        db.refresh(guardian_a)
        db.refresh(guardian_b)
        db.refresh(patient_a)
        db.refresh(patient_b)
        db.refresh(response_a)
        db.refresh(response_b)

        yield {
            "guardian_a": guardian_a,
            "guardian_b": guardian_b,
            "patient_a": patient_a,
            "patient_b": patient_b,
            "response_a": response_a,
            "response_b": response_b,
            "survey": survey,
            "headers_a": {
                "Authorization": (
                    f"Bearer {create_access_token(guardian_a.id)}"
                )
            },
            "headers_b": {
                "Authorization": (
                    f"Bearer {create_access_token(guardian_b.id)}"
                )
            },
        }

    finally:
        db.rollback()

        user_ids = [
            guardian_a.id,
            guardian_b.id,
        ]

        response_ids = [
            response_a.id,
            response_b.id,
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
            ReportRevision
        ).filter(
            ReportRevision
            .survey_response_id
            .in_(response_ids)
        ).delete(
            synchronize_session=False
        )

        db.query(AIRequest).filter(
            AIRequest
            .survey_response_id
            .in_(response_ids)
        ).delete(
            synchronize_session=False
        )

        db.query(AIReport).filter(
            AIReport
            .survey_response_id
            .in_(response_ids)
        ).delete(
            synchronize_session=False
        )

        db.query(
            SurveyResponse
        ).filter(
            SurveyResponse.id.in_(
                response_ids
            )
        ).delete(
            synchronize_session=False
        )

        db.query(Patient).filter(
            Patient.id.in_(
                [
                    patient_a.id,
                    patient_b.id,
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
                ]
            )
        ).delete(
            synchronize_session=False
        )

        db.commit()
        db.close()


def update_payload(
    *,
    name: str = "수정된 환자",
) -> dict:
    profile = valid_profile(
        name=name
    )

    profile["foodPreference"] = (
        "수정된 저염식"
    )

    return {
        "patient": {
            "name": name,
            "birth_date": (
                "1955-05-12"
            ),
            "gender": "여",
            "relation": "자녀",
            "diagnosis": "고혈압",
            "cognitive_status": (
                "NORMAL"
            ),
            "mobility_status": (
                "INDEPENDENT"
            ),
            "address": (
                "서울특별시 송파구"
            ),
            "memo": "수정된 메모",
            "profile": profile,
        },
        "answers": {
            "diagnosis": "고혈압",
            "workType": "방문형",
            "specialNote": (
                "수정된 메모"
            ),
        },
    }


def test_guardian_can_read_owned_patient_survey(
    survey_edit_context,
) -> None:
    response = client.get(
        (
            "/api/survey-responses/"
            "patients/"
            f"{survey_edit_context['patient_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_a"
            ]
        ),
    )

    assert response.status_code == 200

    body = response.json()

    assert (
        body["patient"]["id"]
        == str(
            survey_edit_context[
                "patient_a"
            ].id
        )
    )

    assert (
        body[
            "survey_response"
        ]["id"]
        == str(
            survey_edit_context[
                "response_a"
            ].id
        )
    )

    assert body["can_edit"] is True


def test_other_guardian_patient_survey_is_hidden(
    survey_edit_context,
) -> None:
    response = client.get(
        (
            "/api/survey-responses/"
            "patients/"
            f"{survey_edit_context['patient_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_b"
            ]
        ),
    )

    assert response.status_code == 404


def test_other_guardian_response_update_is_hidden(
    survey_edit_context,
) -> None:
    response = client.patch(
        (
            "/api/survey-responses/"
            f"{survey_edit_context['response_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_b"
            ]
        ),
        json=update_payload(),
    )

    assert response.status_code == 404


def test_patient_and_survey_are_updated_together(
    survey_edit_context,
) -> None:
    response = client.patch(
        (
            "/api/survey-responses/"
            f"{survey_edit_context['response_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_a"
            ]
        ),
        json=update_payload(),
    )

    assert response.status_code == 200

    db = SessionLocal()

    try:
        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == survey_edit_context[
                    "patient_a"
                ].id
            )
            .one()
        )

        survey_response = (
            db.query(
                SurveyResponse
            )
            .filter(
                SurveyResponse.id
                == survey_edit_context[
                    "response_a"
                ].id
            )
            .one()
        )

        assert (
            patient.name
            == "수정된 환자"
        )

        assert patient.address == (
            "서울특별시 송파구"
        )

        assert (
            patient.profile[
                "foodPreference"
            ]
            == "수정된 저염식"
        )

        assert (
            survey_response.answers[
                "specialNote"
            ]
            == "수정된 메모"
        )

    finally:
        db.close()


def test_required_profile_value_is_validated(
    survey_edit_context,
) -> None:
    payload = update_payload()

    payload[
        "patient"
    ][
        "profile"
    ][
        "primaryGuardianName"
    ] = ""

    response = client.patch(
        (
            "/api/survey-responses/"
            f"{survey_edit_context['response_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_a"
            ]
        ),
        json=payload,
    )

    assert response.status_code == 422


def test_unknown_question_key_is_blocked(
    survey_edit_context,
) -> None:
    payload = update_payload()

    payload["answers"][
        "unknownQuestion"
    ] = "민감한 설문 원문"

    response = client.patch(
        (
            "/api/survey-responses/"
            f"{survey_edit_context['response_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_a"
            ]
        ),
        json=payload,
    )

    assert response.status_code == 400

    assert (
        "Unknown question key"
        in str(
            response.json()
        )
    )


def create_ai_report(
    db,
    context,
) -> AIReport:
    report = AIReport(
        survey_response_id=(
            context[
                "response_a"
            ].id
        ),
        user_id=(
            context[
                "guardian_a"
            ].id
        ),
        provider="test",
        model_name="test-model",
        prompt_version="test",
        generation_status=(
            AIReportGenerationStatus
            .PENDING.value
        ),
    )

    db.add(report)
    db.flush()

    return report


@pytest.mark.parametrize(
    "artifact_type",
    [
        "request",
        "report",
        "revision",
    ],
)
def test_ai_artifact_blocks_edit(
    survey_edit_context,
    artifact_type: str,
) -> None:
    db = SessionLocal()

    try:
        report = create_ai_report(
            db,
            survey_edit_context,
        )

        if artifact_type == "request":
            request = AIRequest(
                user_id=(
                    survey_edit_context[
                        "guardian_a"
                    ].id
                ),
                survey_response_id=(
                    survey_edit_context[
                        "response_a"
                    ].id
                ),
                ai_report_id=report.id,
                status=(
                    AIRequestStatus
                    .REQUESTED.value
                ),
            )

            db.add(request)

        if artifact_type == "revision":
            revision = (
                ReportRevision(
                    ai_report_id=(
                        report.id
                    ),
                    survey_response_id=(
                        survey_edit_context[
                            "response_a"
                        ].id
                    ),
                    user_id=(
                        survey_edit_context[
                            "guardian_a"
                        ].id
                    ),
                    revised_result={
                        "result": "test"
                    },
                    review_status=(
                        ReportRevisionStatus
                        .APPROVED.value
                    ),
                )
            )

            db.add(revision)

        db.commit()

    finally:
        db.close()

    response = client.patch(
        (
            "/api/survey-responses/"
            f"{survey_edit_context['response_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_a"
            ]
        ),
        json=update_payload(),
    )

    assert response.status_code == 409

    assert response.json()["detail"] == (
        "AI 케어 스케줄 생성이 "
        "시작된 설문은 수정할 수 없습니다."
    )


def test_transaction_rolls_back_on_failure(
    survey_edit_context,
    monkeypatch,
) -> None:
    def failing_update(
        *,
        patient,
        response,
        update_in,
    ) -> None:
        patient.name = (
            "롤백되어야 하는 이름"
        )

        response.answers = {
            "diagnosis": (
                "롤백되어야 하는 응답"
            )
        }

        raise RuntimeError(
            "forced failure"
        )

    monkeypatch.setattr(
        SurveyService,
        (
            "apply_patient_"
            "survey_update"
        ),
        staticmethod(
            failing_update
        ),
    )

    failure_client = TestClient(
        app,
        raise_server_exceptions=False,
    )

    response = failure_client.patch(
        (
            "/api/survey-responses/"
            f"{survey_edit_context['response_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_a"
            ]
        ),
        json=update_payload(),
    )

    assert response.status_code == 500

    db = SessionLocal()

    try:
        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == survey_edit_context[
                    "patient_a"
                ].id
            )
            .one()
        )

        survey_response = (
            db.query(
                SurveyResponse
            )
            .filter(
                SurveyResponse.id
                == survey_edit_context[
                    "response_a"
                ].id
            )
            .one()
        )

        assert (
            patient.name
            == "환자 A"
        )

        assert (
            survey_response.answers
            == valid_answers()
        )

    finally:
        db.close()


def test_audit_metadata_does_not_contain_survey_text(
    survey_edit_context,
) -> None:
    payload = update_payload()

    payload["answers"][
        "specialNote"
    ] = "감사 로그에 남으면 안 되는 원문"

    response = client.patch(
        (
            "/api/survey-responses/"
            f"{survey_edit_context['response_a'].id}"
        ),
        headers=(
            survey_edit_context[
                "headers_a"
            ]
        ),
        json=payload,
    )

    assert response.status_code == 200

    db = SessionLocal()

    try:
        audit_log = (
            db.query(AuditLog)
            .filter(
                AuditLog.action
                == (
                    AuditLogAction
                    .SURVEY_RESPONSE_SUBMITTED
                    .value
                ),
                AuditLog.target_id
                == survey_edit_context[
                    "response_a"
                ].id,
            )
            .order_by(
                AuditLog.created_at.desc()
            )
            .first()
        )

        assert audit_log is not None

        metadata_text = str(
            audit_log.event_metadata
        )

        assert (
            "감사 로그에 남으면 안 되는 원문"
            not in metadata_text
        )

        assert (
            "profile"
            not in metadata_text
        )

        assert (
            "answers"
            not in metadata_text
        )

    finally:
        db.close()