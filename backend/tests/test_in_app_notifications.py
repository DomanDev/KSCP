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
from app.db.session import (
    SessionLocal,
)
from app.main import app
from app.models.in_app_notification import (
    InAppNotification,
    InAppNotificationCategory,
    InAppNotificationPriority,
    InAppNotificationType,
)
from app.models.user import (
    User,
    UserRole,
)
from app.services.auth_service import (
    AuthService,
)
from app.services.in_app_notification_service import (
    InAppNotificationService,
)


client = TestClient(app)


@pytest.fixture()
def in_app_notification_context():
    db = SessionLocal()

    suffix = uuid.uuid4().hex

    guardian_email = (
        "notification-guardian-"
        f"{suffix}@example.com"
    )

    caregiver_email = (
        "notification-caregiver-"
        f"{suffix}@example.com"
    )

    inactive_email = (
        "notification-inactive-"
        f"{suffix}@example.com"
    )

    dedupe_prefix = (
        f"test-in-app:{suffix}:"
    )

    guardian = User(
        email=guardian_email,
        name="알림 테스트 보호자",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
        is_active=True,
    )

    caregiver = User(
        email=caregiver_email,
        name="알림 테스트 간병인",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.CAREGIVER.value,
        is_active=True,
    )

    inactive_user = User(
        email=inactive_email,
        name="비활성 알림 테스트 계정",
        password_hash=(
            AuthService.hash_password(
                "test-password-123"
            )
        ),
        role=UserRole.GUARDIAN.value,
        is_active=False,
    )

    user_ids: list[uuid.UUID] = []

    try:
        db.add_all(
            [
                guardian,
                caregiver,
                inactive_user,
            ]
        )

        db.flush()

        user_ids.extend(
            [
                guardian.id,
                caregiver.id,
                inactive_user.id,
            ]
        )

        guardian_unread = (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    guardian.id
                ),
                actor_user_id=(
                    caregiver.id
                ),
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_ACCEPTED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .HIGH
                ),
                title=(
                    "간병인이 배정을 "
                    "수락했습니다."
                ),
                description=(
                    "배정 내용을 확인해 주세요."
                ),
                action_url=(
                    "/guardian/caregivers"
                ),
                dedupe_key=(
                    dedupe_prefix
                    + "guardian-unread"
                ),
                payload={
                    "assignment_id": (
                        "test-assignment"
                    ),
                },
            )
        )

        guardian_read = (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    guardian.id
                ),
                actor_user_id=None,
                notification_type=(
                    InAppNotificationType
                    .AI_PLAN_APPROVED
                ),
                category=(
                    InAppNotificationCategory
                    .AI_PLAN
                ),
                priority=(
                    InAppNotificationPriority
                    .NORMAL
                ),
                title=(
                    "AI 케어 계획이 "
                    "승인되었습니다."
                ),
                description=(
                    "최종 계획을 확인해 주세요."
                ),
                action_url=(
                    "/guardian/ai-schedule"
                ),
                dedupe_key=(
                    dedupe_prefix
                    + "guardian-read"
                ),
                payload={},
            )
        )

        guardian_read.is_read = True
        guardian_read.read_at = (
            datetime.now(
                timezone.utc
            )
        )

        caregiver_unread = (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    caregiver.id
                ),
                actor_user_id=(
                    guardian.id
                ),
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_REQUESTED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .HIGH
                ),
                title=(
                    "새 배정 요청이 "
                    "도착했습니다."
                ),
                description=(
                    "배정 조건을 확인해 주세요."
                ),
                action_url=(
                    "/caregiver/requests"
                ),
                dedupe_key=(
                    dedupe_prefix
                    + "caregiver-unread"
                ),
                payload={},
            )
        )

        db.commit()

        db.refresh(guardian_unread)
        db.refresh(guardian_read)
        db.refresh(caregiver_unread)

        yield {
            "guardian_id": guardian.id,
            "caregiver_id": caregiver.id,
            "inactive_user_id": (
                inactive_user.id
            ),
            "guardian_unread_id": (
                guardian_unread.id
            ),
            "guardian_read_id": (
                guardian_read.id
            ),
            "caregiver_unread_id": (
                caregiver_unread.id
            ),
            "dedupe_prefix": (
                dedupe_prefix
            ),
            "guardian_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(guardian.id)}"
                )
            },
            "caregiver_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(caregiver.id)}"
                )
            },
            "inactive_headers": {
                "Authorization": (
                    "Bearer "
                    f"{create_access_token(inactive_user.id)}"
                )
            },
        }

    finally:
        db.rollback()

        db.query(
            InAppNotification
        ).filter(
            InAppNotification.dedupe_key.like(
                f"{dedupe_prefix}%"
            )
        ).delete(
            synchronize_session=False
        )

        if user_ids:
            db.query(User).filter(
                User.id.in_(user_ids)
            ).delete(
                synchronize_session=False
            )

        db.commit()
        db.close()


def test_lists_only_current_users_notifications(
    in_app_notification_context,
) -> None:
    context = (
        in_app_notification_context
    )

    guardian_response = client.get(
        "/api/in-app-notifications",
        headers=context[
            "guardian_headers"
        ],
    )

    assert (
        guardian_response.status_code
        == 200
    ), guardian_response.json()

    guardian_result = (
        guardian_response.json()
    )

    assert guardian_result["total"] == 2

    assert (
        guardian_result["unread_count"]
        == 1
    )

    guardian_ids = {
        item["id"]
        for item
        in guardian_result["items"]
    }

    assert guardian_ids == {
        str(
            context[
                "guardian_unread_id"
            ]
        ),
        str(
            context[
                "guardian_read_id"
            ]
        ),
    }

    caregiver_response = client.get(
        "/api/in-app-notifications",
        headers=context[
            "caregiver_headers"
        ],
    )

    assert (
        caregiver_response.status_code
        == 200
    ), caregiver_response.json()

    caregiver_result = (
        caregiver_response.json()
    )

    assert caregiver_result["total"] == 1

    assert (
        caregiver_result["unread_count"]
        == 1
    )

    assert (
        caregiver_result["items"][0]["id"]
        == str(
            context[
                "caregiver_unread_id"
            ]
        )
    )


def test_filters_notifications(
    in_app_notification_context,
) -> None:
    context = (
        in_app_notification_context
    )

    category_response = client.get(
        "/api/in-app-notifications",
        headers=context[
            "guardian_headers"
        ],
        params={
            "category": "AI_PLAN",
        },
    )

    assert (
        category_response.status_code
        == 200
    ), category_response.json()

    category_result = (
        category_response.json()
    )

    assert category_result["total"] == 1

    assert (
        category_result[
            "items"
        ][0]["category"]
        == "AI_PLAN"
    )

    # unread_count는 현재 필터와 관계없이
    # 계정 전체의 미확인 개수입니다.
    assert (
        category_result["unread_count"]
        == 1
    )

    unread_response = client.get(
        "/api/in-app-notifications",
        headers=context[
            "guardian_headers"
        ],
        params={
            "unread_only": "true",
        },
    )

    assert (
        unread_response.status_code
        == 200
    ), unread_response.json()

    unread_result = (
        unread_response.json()
    )

    assert unread_result["total"] == 1
    assert len(unread_result["items"]) == 1

    assert (
        unread_result[
            "items"
        ][0]["is_read"]
        is False
    )


def test_marks_single_notification_read(
    in_app_notification_context,
) -> None:
    context = (
        in_app_notification_context
    )

    notification_id = str(
        context[
            "guardian_unread_id"
        ]
    )

    # 다른 사용자는 알림 ID를 알아도
    # 읽음 처리할 수 없습니다.
    forbidden_response = client.patch(
        (
            "/api/in-app-notifications/"
            f"{notification_id}/read"
        ),
        headers=context[
            "caregiver_headers"
        ],
    )

    assert (
        forbidden_response.status_code
        == 404
    )

    read_response = client.patch(
        (
            "/api/in-app-notifications/"
            f"{notification_id}/read"
        ),
        headers=context[
            "guardian_headers"
        ],
    )

    assert (
        read_response.status_code
        == 200
    ), read_response.json()

    read_result = read_response.json()

    assert read_result["is_read"] is True
    assert read_result["read_at"] is not None

    list_response = client.get(
        "/api/in-app-notifications",
        headers=context[
            "guardian_headers"
        ],
        params={
            "unread_only": "true",
        },
    )

    assert (
        list_response.status_code
        == 200
    ), list_response.json()

    assert (
        list_response.json()["total"]
        == 0
    )

    assert (
        list_response.json()[
            "unread_count"
        ]
        == 0
    )


def test_marks_all_notifications_read(
    in_app_notification_context,
) -> None:
    context = (
        in_app_notification_context
    )

    read_all_response = client.patch(
        (
            "/api/in-app-notifications/"
            "read-all"
        ),
        headers=context[
            "guardian_headers"
        ],
    )

    assert (
        read_all_response.status_code
        == 200
    ), read_all_response.json()

    assert (
        read_all_response.json()[
            "updated_count"
        ]
        == 1
    )

    list_response = client.get(
        "/api/in-app-notifications",
        headers=context[
            "guardian_headers"
        ],
    )

    assert (
        list_response.status_code
        == 200
    ), list_response.json()

    result = list_response.json()

    assert result["unread_count"] == 0

    assert all(
        item["is_read"]
        for item in result["items"]
    )


def test_inactive_user_is_rejected(
    in_app_notification_context,
) -> None:
    context = (
        in_app_notification_context
    )

    response = client.get(
        "/api/in-app-notifications",
        headers=context[
            "inactive_headers"
        ],
    )

    assert response.status_code == 403

    assert (
        response.json()["detail"]
        == "User account is inactive."
    )


def test_duplicate_dedupe_key_is_not_created(
    in_app_notification_context,
) -> None:
    context = (
        in_app_notification_context
    )

    db = SessionLocal()

    dedupe_key = (
        context["dedupe_prefix"]
        + "duplicate"
    )

    try:
        first = (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    context["guardian_id"]
                ),
                actor_user_id=None,
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_STARTED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .NORMAL
                ),
                title=(
                    "돌봄이 시작되었습니다."
                ),
                description=(
                    "배정 상태를 확인해 주세요."
                ),
                action_url=(
                    "/guardian/patients"
                ),
                dedupe_key=dedupe_key,
                payload={},
            )
        )

        second = (
            InAppNotificationService
            .create_notification(
                db,
                recipient_user_id=(
                    context["guardian_id"]
                ),
                actor_user_id=None,
                notification_type=(
                    InAppNotificationType
                    .ASSIGNMENT_STARTED
                ),
                category=(
                    InAppNotificationCategory
                    .ASSIGNMENT
                ),
                priority=(
                    InAppNotificationPriority
                    .NORMAL
                ),
                title=(
                    "중복 호출입니다."
                ),
                description=(
                    "새 행이 생성되면 안 됩니다."
                ),
                action_url=(
                    "/guardian/patients"
                ),
                dedupe_key=dedupe_key,
                payload={},
            )
        )

        db.commit()

        assert first.id == second.id

        count = (
            db.query(
                InAppNotification
            )
            .filter(
                InAppNotification
                .dedupe_key
                == dedupe_key
            )
            .count()
        )

        assert count == 1

    finally:
        db.close()