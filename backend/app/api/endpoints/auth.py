from decimal import Decimal

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_active_user
from app.core.config import settings
from app.core.rate_limit import limiter
from app.models.audit_log import (
    AuditActorRole,
    AuditLogAction,
    AuditTargetType,
)
from app.models.caregiver import (
    Caregiver,
    CaregiverStatus,
)
from app.models.user import User, UserRole
from app.schemas.auth import (
    DevLoginRequest,
    DevLoginResponse,
    LoginRequest,
    PasswordChangeRequest,
    RegisterRequest,
    TokenResponse,
)
from app.schemas.user import (
    UserCreate,
    UserRead,
    UserUpdate,
)
from app.services.audit_service import AuditService
from app.services.auth_service import AuthService

router = APIRouter()


def get_audit_actor_role(
    user: User,
) -> AuditActorRole:
    if user.role == UserRole.ADMIN.value:
        return AuditActorRole.ADMIN

    return AuditActorRole.USER


def audit_login_failure(
    db: Session,
    request: Request,
    *,
    endpoint: str,
    failure_category: str,
) -> None:
    AuditService.create_audit_log(
        db,
        actor_user_id=None,
        actor_role=AuditActorRole.SYSTEM,
        action=AuditLogAction.USER_LOGIN_FAILED,
        target_type=AuditTargetType.SYSTEM,
        metadata={
            "endpoint": endpoint,
            "success": False,
            "safe_failure_category": failure_category,
        },
        request=request,
    )
    AuditService.create_repeated_login_failure_alert_if_needed(
        db,
        request=request,
        endpoint=endpoint,
    )


def audit_login_success(
    db: Session,
    request: Request,
    *,
    endpoint: str,
    user: User,
) -> None:
    AuditService.create_audit_log(
        db,
        actor_user_id=user.id,
        actor_role=get_audit_actor_role(user),
        action=AuditLogAction.USER_LOGGED_IN,
        target_type=AuditTargetType.USER,
        target_id=user.id,
        target_user_id=user.id,
        metadata={
            "endpoint": endpoint,
            "success": True,
        },
        request=request,
    )


def build_user_read(
    db: Session,
    user: User,
) -> UserRead:
    """
    User ORM 객체를 UserRead 응답으로 변환하고
    최근 로그인 시간을 함께 포함합니다.
    """

    user_read = UserRead.model_validate(user)

    return user_read.model_copy(
        update={
            "last_login_at": (
                AuditService.get_latest_login_at(
                    db,
                    user_id=user.id,
                )
            )
        }
    )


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
    normalized_email = (
        AuthService.normalize_email(
            str(user_in.email)
        )
    )

    existing_user = (
        AuthService.get_user_by_email(
            db,
            normalized_email,
        )
    )

    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered.",
        )

    try:
        user = AuthService.create_registered_user(
            db,
            UserCreate(
                email=normalized_email,
                name=user_in.name,
                password=user_in.password,
                role=user_in.role.value,
            ),
        )

        db.commit()
        db.refresh(user)

        AuditService.create_audit_log(
            db,
            actor_user_id=user.id,
            actor_role=get_audit_actor_role(user),
            action=AuditLogAction.USER_REGISTERED,
            target_type=AuditTargetType.USER,
            target_id=user.id,
            target_user_id=user.id,
            metadata={
                "endpoint": "register",
                "success": True,
            },
            request=request,
        )

        return user

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email is already registered.",
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )


@router.post(
    "/login",
    response_model=TokenResponse,
)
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
        audit_login_failure(
            db,
            request,
            endpoint="login",
            failure_category="invalid_credentials",
        )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={
                "WWW-Authenticate": "Bearer",
            },
        )

    if not user.is_active:
        audit_login_failure(
            db,
            request,
            endpoint="login",
            failure_category="inactive_user",
        )

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive.",
        )

    access_token = (
        AuthService.create_access_token_for_user(
            user
        )
    )

    audit_login_success(
        db,
        request,
        endpoint="login",
        user=user,
    )

    return TokenResponse(
        access_token=access_token
    )


# Swagger Authorize 인증용 Form Data 엔드포인트
@router.post(
    "/token",
    response_model=TokenResponse,
)
@limiter.limit("5/minute")
def login_for_swagger_token(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
) -> TokenResponse:
    user = AuthService.authenticate_user(
        db,
        email=form_data.username,
        password=form_data.password,
    )

    if user is None:
        audit_login_failure(
            db,
            request,
            endpoint="token",
            failure_category="invalid_credentials",
        )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={
                "WWW-Authenticate": "Bearer",
            },
        )

    if not user.is_active:
        audit_login_failure(
            db,
            request,
            endpoint="token",
            failure_category="inactive_user",
        )

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive.",
        )

    access_token = (
        AuthService.create_access_token_for_user(
            user
        )
    )

    audit_login_success(
        db,
        request,
        endpoint="token",
        user=user,
    )

    return TokenResponse(
        access_token=access_token
    )


def ensure_dev_caregiver_profile(
    db: Session,
    caregiver_user: User,
) -> Caregiver:
    """
    개발용 간병인 계정에 연결된
    Caregiver 프로필을 보장합니다.
    """

    caregiver = (
        db.query(Caregiver)
        .filter(
            Caregiver.user_id
            == caregiver_user.id
        )
        .first()
    )

    if caregiver is not None:
        return caregiver

    caregiver = Caregiver(
        user_id=caregiver_user.id,
        name=(
            caregiver_user.name
            or "테스트 간병인"
        ),
        phone="010-0000-0000",
        gender="FEMALE",
        experience_years=5,
        introduction=(
            "환자의 일상생활 지원과 안전 관리를 "
            "돕는 테스트 간병인입니다."
        ),
        services=[
            "신체",
            "이동",
            "복약",
            "인지",
            "정서",
        ],
        service_regions=[
            "서울",
            "경기",
        ],
        languages=[
            "한국어",
        ],
        certifications=[
            "요양보호사",
        ],
        preferred_work_types=[
            "방문형",
            "주간",
        ],
        availability={
            "월": [
                9,
                10,
                11,
                13,
                14,
                15,
                16,
                17,
            ],
            "화": [
                9,
                10,
                11,
                13,
                14,
                15,
                16,
                17,
            ],
            "수": [
                9,
                10,
                11,
                13,
                14,
                15,
                16,
                17,
            ],
            "목": [
                9,
                10,
                11,
                13,
                14,
                15,
                16,
                17,
            ],
            "금": [
                9,
                10,
                11,
                13,
                14,
                15,
                16,
                17,
            ],
        },
        base_hourly_rate=Decimal("18000"),
        rating=Decimal("4.80"),
        review_count=12,
        status=CaregiverStatus.ACTIVE.value,
        profile={
            "is_dev_profile": True,
        },
    )

    db.add(caregiver)
    db.flush()

    return caregiver


@router.post(
    "/dev-login",
    response_model=DevLoginResponse,
)
def dev_login(
    request: Request,
    payload: DevLoginRequest,
    db: Session = Depends(get_db),
) -> DevLoginResponse:
    if settings.environment != "dev":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "Dev login is only available "
                "in dev environment."
            ),
        )

    email_by_role = {
        UserRole.ADMIN: "admin@test.com",
        UserRole.GUARDIAN: "guardian@test.com",
        UserRole.CAREGIVER: "caregiver@test.com",
    }

    name_by_role = {
        UserRole.ADMIN: "관리자",
        UserRole.GUARDIAN: "보호자",
        UserRole.CAREGIVER: "간병인",
    }

    email = email_by_role[payload.role]

    user = AuthService.get_user_by_email(
        db,
        email,
    )

    if user is None:
        user = AuthService.create_user(
            db,
            UserCreate(
                email=email,
                name=name_by_role[payload.role],
                password="test1234!",
                role=payload.role,
            ),
        )

        user.is_verified = True

        db.commit()
        db.refresh(user)

    elif user.name is None:
        user.name = name_by_role[payload.role]

        db.commit()
        db.refresh(user)

    if user.role == UserRole.CAREGIVER.value:
        ensure_dev_caregiver_profile(
            db,
            user,
        )

        db.commit()

    access_token = (
        AuthService.create_access_token_for_user(
            user
        )
    )

    audit_login_success(
        db,
        request,
        endpoint="dev-login",
        user=user,
    )

    return DevLoginResponse(
        access_token=access_token,
        token_type="bearer",
        role=payload.role,
    )


@router.get(
    "/me",
    response_model=UserRead,
)
def read_me(
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_active_user
    ),
) -> UserRead:
    return build_user_read(
        db,
        current_user,
    )


@router.patch(
    "/me",
    response_model=UserRead,
)
def update_me(
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_active_user
    ),
) -> UserRead:
    update_data = user_in.model_dump(
        exclude_unset=True
    )

    caregiver: Caregiver | None = None

    if (
        current_user.role
        == UserRole.CAREGIVER.value
    ):
        caregiver = (
            db.query(Caregiver)
            .filter(
                Caregiver.user_id
                == current_user.id
            )
            .first()
        )

        if caregiver is None:
            raise HTTPException(
                status_code=(
                    status.HTTP_404_NOT_FOUND
                ),
                detail=(
                    "Caregiver profile not found."
                ),
            )

    for field, value in update_data.items():
        setattr(
            current_user,
            field,
            value,
        )

    if caregiver is not None:
        synchronized_fields = {
            "name",
            "phone",
            "birth_date",
            "gender",
        }

        for field in synchronized_fields:
            if field not in update_data:
                continue

            setattr(
                caregiver,
                field,
                update_data[field],
            )

    db.commit()
    db.refresh(current_user)

    if caregiver is not None:
        db.refresh(caregiver)

    return build_user_read(
        db,
        current_user,
    )


@router.patch(
    "/me/password",
    status_code=status.HTTP_204_NO_CONTENT,
)
def change_my_password(
    payload: PasswordChangeRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_active_user
    ),
) -> Response:
    is_current_password_valid = (
        AuthService.verify_password(
            payload.current_password,
            current_user.password_hash,
        )
    )

    if not is_current_password_valid:
        raise HTTPException(
            status_code=(
                status.HTTP_400_BAD_REQUEST
            ),
            detail=(
                "현재 비밀번호가 올바르지 않습니다."
            ),
        )

    is_same_password = (
        AuthService.verify_password(
            payload.new_password,
            current_user.password_hash,
        )
    )

    if is_same_password:
        raise HTTPException(
            status_code=(
                status.HTTP_400_BAD_REQUEST
            ),
            detail=(
                "현재 비밀번호와 다른 "
                "비밀번호를 입력해 주세요."
            ),
        )

    current_user.password_hash = (
        AuthService.hash_password(
            payload.new_password
        )
    )

    db.commit()

    AuditService.create_audit_log(
        db,
        actor_user_id=current_user.id,
        actor_role=get_audit_actor_role(current_user),
        action=AuditLogAction.USER_CHANGED_PASSWORD,
        target_type=AuditTargetType.USER,
        target_id=current_user.id,
        target_user_id=current_user.id,
        metadata={
            "endpoint": "change_my_password",
            "success": True,
        },
        request=request,
    )

    return Response(
        status_code=(
            status.HTTP_204_NO_CONTENT
        )
    )
