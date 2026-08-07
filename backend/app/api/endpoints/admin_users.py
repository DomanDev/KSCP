from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User, UserRole
from app.schemas.user import (
    AdminPasswordResetRead,
    AdminUserCreate,
    AdminUserCreateRead,
    AdminUserRead,
    AdminUserUpdate,
)
from app.services.admin_user_service import AdminUserService
from app.services.audit_service import AuditService

router = APIRouter()


@router.get("", response_model=list[AdminUserRead])
def list_admin_users(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=100),
    role_filter: UserRole | None = Query(default=None, alias="role"),
    is_active: bool | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[AdminUserRead]:
    return AdminUserService.list_users(
        db,
        skip=skip,
        limit=limit,
        search=search,
        role=role_filter.value if role_filter else None,
        is_active=is_active,
    )


@router.post("", response_model=AdminUserCreateRead, status_code=status.HTTP_201_CREATED)
def create_admin_user(
    user_in: AdminUserCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AdminUserCreateRead:
    generated_password = user_in.password is None
    temporary_password = user_in.password or AdminUserService.generate_temporary_password()
    try:
        user = AdminUserService.create_user(
            db,
            email=str(user_in.email),
            name=user_in.name,
            phone=user_in.phone,
            role=user_in.role,
            password=temporary_password,
        )
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered.",
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_CREATED_USER,
        target_type=AuditTargetType.USER,
        target_id=user.id,
        target_user_id=user.id,
        metadata={
            "endpoint": "create_admin_user",
            "success": True,
            "role_after": user.role,
        },
        request=request,
    )

    return AdminUserCreateRead(
        user=AdminUserService.build_user_read(db, user),
        temporary_password=temporary_password if generated_password else None,
    )


@router.get("/{user_id}", response_model=AdminUserRead)
def get_admin_user(
    user_id: UUID,
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> AdminUserRead:
    user = AdminUserService.get_user(db, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    return AdminUserService.build_user_read(db, user)


@router.patch("/{user_id}", response_model=AdminUserRead)
def update_admin_user(
    user_id: UUID,
    user_in: AdminUserUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AdminUserRead:
    user = AdminUserService.get_user(db, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    update_data = user_in.model_dump(exclude_unset=True)
    was_active = user.is_active
    role_before = user.role
    try:
        updated = AdminUserService.update_user(
            db,
            user=user,
            current_admin=current_admin,
            update_data=update_data,
        )
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered.",
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    if was_active and updated.is_active is False:
        AuditService.create_audit_log(
            db,
            actor_user_id=current_admin.id,
            actor_role=AuditActorRole.ADMIN,
            action=AuditLogAction.USER_ACCOUNT_DISABLED,
            target_type=AuditTargetType.USER,
            target_id=updated.id,
            target_user_id=updated.id,
            metadata={
                "endpoint": "update_admin_user",
                "success": True,
                "status_before": "ACTIVE",
                "status_after": "INACTIVE",
            },
            request=request,
        )

    if not was_active and updated.is_active is True:
        AuditService.create_audit_log(
            db,
            actor_user_id=current_admin.id,
            actor_role=AuditActorRole.ADMIN,
            action=AuditLogAction.USER_ACCOUNT_ENABLED,
            target_type=AuditTargetType.USER,
            target_id=updated.id,
            target_user_id=updated.id,
            metadata={
                "endpoint": "update_admin_user",
                "success": True,
                "status_before": "INACTIVE",
                "status_after": "ACTIVE",
            },
            request=request,
        )

    if role_before != updated.role:
        AuditService.create_audit_log(
            db,
            actor_user_id=current_admin.id,
            actor_role=AuditActorRole.ADMIN,
            action=AuditLogAction.USER_ROLE_CHANGED,
            target_type=AuditTargetType.USER,
            target_id=updated.id,
            target_user_id=updated.id,
            metadata={
                "endpoint": "update_admin_user",
                "success": True,
                "role_before": role_before,
                "role_after": updated.role,
            },
            request=request,
        )

    if update_data:
        AuditService.create_audit_log(
            db,
            actor_user_id=current_admin.id,
            actor_role=AuditActorRole.ADMIN,
            action=AuditLogAction.ADMIN_UPDATED_USER,
            target_type=AuditTargetType.USER,
            target_id=updated.id,
            target_user_id=updated.id,
            metadata={
                "endpoint": "update_admin_user",
                "success": True,
            },
            request=request,
        )

    return AdminUserService.build_user_read(db, updated)


@router.post("/{user_id}/reset-password", response_model=AdminPasswordResetRead)
def reset_admin_user_password(
    user_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AdminPasswordResetRead:
    user = AdminUserService.get_user(db, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    temporary_password = AdminUserService.reset_password(db, user=user)
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_RESET_USER_PASSWORD,
        target_type=AuditTargetType.USER,
        target_id=user.id,
        target_user_id=user.id,
        metadata={
            "endpoint": "reset_admin_user_password",
            "success": True,
        },
        request=request,
    )
    return AdminPasswordResetRead(user_id=user.id, temporary_password=temporary_password)
