from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_active_user
from app.core.rate_limit import limiter
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserCreate, UserRead
from app.services.audit_service import AuditService
from app.services.auth_service import AuthService

router = APIRouter()


@router.post(
    "/register",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("3/minute")
def register(
    request: Request,
    user_in: RegisterRequest,
    db: Session = Depends(get_db),
) -> User:
    normalized_email = AuthService.normalize_email(str(user_in.email))

    if AuthService.get_user_by_email(db, normalized_email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered.",
        )

    try:
        user = AuthService.create_user(
            db,
            UserCreate(email=normalized_email, password=user_in.password),
        )
        db.commit()
        db.refresh(user)
        AuditService.create_audit_log(
            db,
            actor_user_id=user.id,
            actor_role=AuditActorRole.USER,
            action=AuditLogAction.USER_REGISTERED,
            target_type=AuditTargetType.USER,
            target_id=user.id,
            target_user_id=user.id,
            metadata={"endpoint": "register", "success": True},
            request=request,
        )
        return user
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered.",
        )


@router.post("/login", response_model=TokenResponse)
@limiter.limit("5/minute")
def login(
    request: Request,
    credentials: LoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    user = AuthService.authenticate_user(
        db,
        email=str(credentials.email),
        password=credentials.password,
    )
    if user is None:
        AuditService.create_audit_log(
            db,
            actor_user_id=None,
            actor_role=AuditActorRole.SYSTEM,
            action=AuditLogAction.USER_LOGIN_FAILED,
            target_type=AuditTargetType.SYSTEM,
            metadata={
                "endpoint": "login",
                "success": False,
                "safe_failure_category": "invalid_credentials",
            },
            request=request,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        AuditService.create_audit_log(
            db,
            actor_user_id=None,
            actor_role=AuditActorRole.SYSTEM,
            action=AuditLogAction.USER_LOGIN_FAILED,
            target_type=AuditTargetType.SYSTEM,
            metadata={
                "endpoint": "login",
                "success": False,
                "safe_failure_category": "inactive_user",
            },
            request=request,
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive.",
        )

    access_token = AuthService.create_access_token_for_user(user)
    AuditService.create_audit_log(
        db,
        actor_user_id=user.id,
        actor_role=AuditActorRole(user.role),
        action=AuditLogAction.USER_LOGGED_IN,
        target_type=AuditTargetType.USER,
        target_id=user.id,
        target_user_id=user.id,
        metadata={"endpoint": "login", "success": True},
        request=request,
    )
    return TokenResponse(access_token=access_token)


@router.get("/me", response_model=UserRead)
def read_me(current_user: User = Depends(require_active_user)) -> User:
    return current_user
