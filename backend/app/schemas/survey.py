from pydantic import BaseModel, Field
from typing import Dict, Any, Optional

# JSONB에 들어갈 데이터가 무분별하게 오염되는 것을 막기 위해, 
# 프론트엔드에서 넘어오는 섹션별 최소한의 데이터 타입을 애플리케이션 레벨에서 강제 검증함.

class MedicalHistorySection(BaseModel):
    underlying_conditions: list[str] = Field(default_factory=list)
    past_surgeries: Optional[str] = None

class SymptomsSection(BaseModel):
    primary_symptom: str
    # 심각도는 무조건 1에서 10 사이의 정수로만 들어오도록 강제하여 AI 프롬프트 분석 시의 오류를 예방함.
    severity: int = Field(..., ge=1, le=10) 

class SurveyUpdateRequest(BaseModel):
    section_name: str
    section_data: Dict[str, Any] 
    expected_version: int