from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.user import UserRole


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = UserRole.USER


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    role: UserRole
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime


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
