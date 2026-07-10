from pydantic import BaseModel, EmailStr, Field, field_validator
from app.models.user import UserRole

class RegisterRequest(BaseModel):
    email: EmailStr
    name: str | None = Field(default=None, min_length=2, max_length=50)
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = UserRole.USER

    @field_validator("role")
    @classmethod
    def reject_admin_self_registration(cls, value: UserRole) -> UserRole:
        if value == UserRole.ADMIN:
            raise ValueError("ADMIN registration is not allowed.")
        return value

class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class SendCodeRequest(BaseModel):
    target: str
    target_type: str

class VerifyCodeRequest(BaseModel):
    target: str
    code: str = Field(..., min_length=6, max_length=6)

class DevLoginRequest(BaseModel):
    role: UserRole

class DevLoginResponse(TokenResponse):
    role: UserRole
