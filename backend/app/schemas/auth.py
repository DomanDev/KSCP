from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.models.user import UserRole


class RegisterRequest(BaseModel):
    email: EmailStr
    name: str | None = Field(default=None, min_length=2, max_length=50)
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        if not any(char.isalpha() for char in value):
            raise ValueError("Password must include a letter.")
        if not any(char.isdigit() for char in value):
            raise ValueError("Password must include a number.")
        return value

    @field_validator("role")
    @classmethod
    def allow_public_registration_roles(cls, value: UserRole) -> UserRole:
        if value not in {UserRole.GUARDIAN, UserRole.CAREGIVER}:
            raise ValueError("Only GUARDIAN or CAREGIVER registration is allowed.")
        return value

    @model_validator(mode="after")
    def require_caregiver_name(self) -> "RegisterRequest":
        if self.role == UserRole.CAREGIVER and not self.name:
            raise ValueError("CAREGIVER registration requires a name.")
        return self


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

class PasswordChangeRequest(BaseModel):
    current_password: str = Field(
        ...,
        min_length=1,
        max_length=128,
    )
    new_password: str = Field(
        ...,
        min_length=8,
        max_length=128,
    )

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        if not any(char.isalpha() for char in value):
            raise ValueError(
                "New password must include a letter."
            )
        if not any(char.isdigit() for char in value):
            raise ValueError(
                "New password must include a number."
            )
        return value
