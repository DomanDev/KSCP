from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm  # 👈 스웨거 Form Data 연동용 추가
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_active_user
from app.core.config import settings
from app.core.rate_limit import limiter
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.models.user import User, UserRole
from decimal import Decimal
from app.models.caregiver import Caregiver, CaregiverStatus
from app.schemas.auth import DevLoginRequest, DevLoginResponse, LoginRequest, RegisterRequest, TokenResponse
from app.schemas.user import UserCreate, UserRead, UserUpdate
from app.services.audit_service import AuditService
from app.services.auth_service import AuthService

router = APIRouter()


def get_audit_actor_role(user: User) -> AuditActorRole:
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
        metadata={"endpoint": endpoint, "success": True},
        request=request,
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
    normalized_email = AuthService.normalize_email(str(user_in.email))

    if AuthService.get_user_by_email(db, normalized_email):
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
    except ValueError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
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
        audit_login_failure(
            db,
            request,
            endpoint="login",
            failure_category="invalid_credentials",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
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

    access_token = AuthService.create_access_token_for_user(user)
    audit_login_success(
        db,
        request,
        endpoint="login",
        user=user,
    )
    return TokenResponse(access_token=access_token)

# swagger authorize(자물쇠) 인증 처리 전용 엔드포인트 추가
@router.post("/token", response_model=TokenResponse)
@limiter.limit("5/minute")
def login_for_swagger_token(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
) -> TokenResponse:
    # 자물쇠가 폼 데이터로 쏜 username과 password를 파싱하여 기존 인증 로직에 삽입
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
            headers={"WWW-Authenticate": "Bearer"},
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

    access_token = AuthService.create_access_token_for_user(user)
    audit_login_success(
        db,
        request,
        endpoint="token",
        user=user,
    )
    return TokenResponse(access_token=access_token)

def ensure_dev_caregiver_profile(
    db: Session,
    caregiver_user: User,
) -> Caregiver:
    """개발용 간병인 계정에 연결된 프로필을 보장합니다."""

    caregiver = (
        db.query(Caregiver)
        .filter(Caregiver.user_id == caregiver_user.id)
        .first()
    )

    if caregiver is not None:
        return caregiver

    caregiver = Caregiver(
        user_id=caregiver_user.id,
        name=caregiver_user.name or "테스트 간병인",
        phone="010-0000-0000",
        gender="FEMALE",
        experience_years=5,
        introduction="환자의 일상생활 지원과 안전 관리를 돕는 테스트 간병인입니다.",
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
            "월": [9, 10, 11, 13, 14, 15, 16, 17],
            "화": [9, 10, 11, 13, 14, 15, 16, 17],
            "수": [9, 10, 11, 13, 14, 15, 16, 17],
            "목": [9, 10, 11, 13, 14, 15, 16, 17],
            "금": [9, 10, 11, 13, 14, 15, 16, 17],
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

@router.post("/dev-login", response_model=DevLoginResponse)
def dev_login(
    payload: DevLoginRequest,
    db: Session = Depends(get_db),
) -> DevLoginResponse:
    if settings.environment != "dev":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Dev login is only available in dev environment.",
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
    user = AuthService.get_user_by_email(db, email)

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
        ensure_dev_caregiver_profile(db, user)
        db.commit()

    access_token = AuthService.create_access_token_for_user(user)

    return DevLoginResponse(
        access_token=access_token,
        token_type="bearer",
        role=payload.role,
    )


@router.get("/me", response_model=UserRead)
def read_me(current_user: User = Depends(require_active_user)) -> User:
    return current_user


@router.patch("/me", response_model=UserRead)
def update_me(
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_active_user),
) -> User:
    update_data = user_in.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(current_user, field, value)

    db.commit()
    db.refresh(current_user)

    return current_user
