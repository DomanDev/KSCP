from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Query,
    status,
)
from sqlalchemy.orm import Session

from app.api.deps import (
    get_db,
    require_active_user,
)
from app.models.in_app_notification import (
    InAppNotificationCategory,
)
from app.models.user import User
from app.schemas.in_app_notification import (
    InAppNotificationListRead,
    InAppNotificationMarkAllRead,
    InAppNotificationRead,
)
from app.services.in_app_notification_service import (
    InAppNotificationService,
)


router = APIRouter()


@router.get(
    "",
    response_model=(
        InAppNotificationListRead
    ),
)
def list_my_in_app_notifications(
    skip: int = Query(
        default=0,
        ge=0,
    ),
    limit: int = Query(
        default=50,
        ge=1,
        le=100,
    ),
    category:
        InAppNotificationCategory
        | None = Query(
            default=None
        ),
    unread_only: bool = Query(
        default=False
    ),
    db: Session = Depends(
        get_db
    ),
    current_user: User = Depends(
        require_active_user
    ),
) -> InAppNotificationListRead:
    (
        items,
        total,
        unread_count,
    ) = (
        InAppNotificationService
        .list_for_user(
            db,
            user_id=current_user.id,
            skip=skip,
            limit=limit,
            category=category,
            unread_only=(
                unread_only
            ),
        )
    )

    return (
        InAppNotificationListRead(
            items=[
                InAppNotificationRead
                .model_validate(item)
                for item in items
            ],
            total=total,
            unread_count=(
                unread_count
            ),
        )
    )


@router.patch(
    "/read-all",
    response_model=(
        InAppNotificationMarkAllRead
    ),
)
def mark_all_my_notifications_read(
    db: Session = Depends(
        get_db
    ),
    current_user: User = Depends(
        require_active_user
    ),
) -> InAppNotificationMarkAllRead:
    updated_count = (
        InAppNotificationService
        .mark_all_read(
            db,
            user_id=current_user.id,
        )
    )

    db.commit()

    return (
        InAppNotificationMarkAllRead(
            updated_count=(
                updated_count
            )
        )
    )


@router.patch(
    "/{notification_id}/read",
    response_model=(
        InAppNotificationRead
    ),
)
def mark_my_notification_read(
    notification_id: UUID,
    db: Session = Depends(
        get_db
    ),
    current_user: User = Depends(
        require_active_user
    ),
) -> InAppNotificationRead:
    notification = (
        InAppNotificationService
        .get_for_user(
            db,
            notification_id=(
                notification_id
            ),
            user_id=current_user.id,
        )
    )

    if notification is None:
        raise HTTPException(
            status_code=(
                status
                .HTTP_404_NOT_FOUND
            ),
            detail=(
                "Notification not found."
            ),
        )

    notification = (
        InAppNotificationService
        .mark_read(
            db,
            notification=(
                notification
            ),
        )
    )

    db.commit()
    db.refresh(notification)

    return (
        InAppNotificationRead
        .model_validate(
            notification
        )
    )