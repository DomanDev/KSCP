from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PatientCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    birth_date: date | None = None
    gender: str | None = Field(default=None, max_length=20)
    relation: str | None = Field(default=None, max_length=50)
    phone: str | None = Field(default=None, max_length=30)
    diagnosis: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)
    memo: str | None = None
    profile: dict[str, Any] = Field(default_factory=dict)

class PatientUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=50)
    birth_date: date | None = None
    gender: str | None = Field(default=None, max_length=20)
    relation: str | None = Field(default=None, max_length=50)
    phone: str | None = Field(default=None, max_length=30)
    diagnosis: str | None = Field(default=None, max_length=255)
    address: str | None = Field(default=None, max_length=255)
    memo: str | None = None
    profile: dict[str, Any] | None = None
    
class PatientRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    guardian_id: UUID
    name: str
    birth_date: date | None
    gender: str | None
    relation: str | None
    phone: str | None
    diagnosis: str | None
    address: str | None
    memo: str | None
    care_status: str
    profile: dict[str, Any]
    created_at: datetime
    updated_at: datetime