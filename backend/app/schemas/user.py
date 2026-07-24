from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.user import UserRole


class UserCreate(BaseModel):
    email: EmailStr
    name: str | None = Field(default=None, max_length=50)
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    email: EmailStr
    name: str | None
    phone: str | None
    birth_date: date | None
    gender: str | None
    address: str | None
    role: UserRole
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime
    last_login_at: datetime | None = None


class AdminUserCreate(BaseModel):
    email: EmailStr
    name: str = Field(..., min_length=1, max_length=50)
    phone: str | None = Field(default=None, max_length=30)
    role: UserRole
    password: str | None = Field(default=None, min_length=8, max_length=128)


class AdminUserUpdate(BaseModel):
    email: EmailStr | None = None
    name: str | None = Field(default=None, min_length=1, max_length=50)
    phone: str | None = Field(default=None, max_length=30)
    role: UserRole | None = None
    is_active: bool | None = None


class AdminUserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    name: str | None
    phone: str | None
    role: UserRole
    is_active: bool
    is_verified: bool
    patient_count: int
    assignment_count: int
    last_login_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class AdminPasswordResetRead(BaseModel):
    user_id: UUID
    temporary_password: str


class AdminUserCreateRead(BaseModel):
    user: AdminUserRead
    temporary_password: str | None = None


class UserUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    phone: str | None = Field(default=None, max_length=30)
    birth_date: date | None = None
    gender: str | None = Field(default=None, max_length=20)
    address: str | None = Field(default=None, max_length=255)
    
class UserCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=50)
    dob: str = Field(..., description="YYYY-MM-DD")
    phone: str = Field(..., min_length=10, max_length=15)
    email: EmailStr
    provider: str = Field(default="local")
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("dob")
    @classmethod
    def validate_dob(cls, value: str) -> str:
        datetime.strptime(value, "%Y-%m-%d")
        return value
