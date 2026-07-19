import re
from typing import Any, Dict

# [보안 강화] 정교화된 PII 탐지 정규식 컴파일
EMAIL_PATTERN = re.compile(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}')

# 010 휴대폰, 02/031 등 지역번호, 050 안심번호 모두 대응 (하이픈, 공백, 온점 유무 상관없음)
PHONE_PATTERN = re.compile(r'(010|02|0[3-6][1-5]|050\d)[-.\s]?(\d{3,4})[-.\s]?(\d{4})\b')

# 주민등록번호 및 외국인등록번호 패턴 (뒷자리 첫 번호만 남기거나 전체 마스킹)
RRN_PATTERN = re.compile(r'\b\d{6}[-.\s]?[1-4]\d{6}\b')


def redact_text_pii(text: str, patient_name: str | None = None) -> str:
    """
    단일 문자열 내부의 이메일, 전화번호, 주민번호 및 특정 실명을 마스킹합니다.
    """
    if not text:
        return text

    # 1. 패턴 기반 마스킹
    text = EMAIL_PATTERN.sub('[REDACTED_EMAIL]', text)
    text = PHONE_PATTERN.sub('[REDACTED_PHONE]', text)
    text = RRN_PATTERN.sub('[REDACTED_IDENTIFIER]', text)

    # 2. 동적 이름 마스킹 (데이터베이스에서 넘어온 환자/보호자 실명이 존재할 경우)
    if patient_name and len(patient_name) >= 2:
        # '홍길동', '홍길동 어르신', '홍길동님' 등 유연하게 매칭
        name_pattern = re.compile(rf'{re.escape(patient_name)}(?: 어르신|님| 보호자)?')
        text = name_pattern.sub('[REDACTED_NAME]', text)

    return text


def redact_pii(data: Dict[str, Any], patient_name: str | None = None) -> Dict[str, Any]:
    """
    SECURITY [2026-07-19]: HIPAA 및 국내 개인정보보호법 준수를 위해 
    설문 응답(JSONB) 내부를 순회하며 민감 정보를 강제로 비식별화 처리합니다.
    """
    redacted_data = {}
    
    for key, value in data.items():
        if isinstance(value, str):
            redacted_data[key] = redact_text_pii(value, patient_name)
        elif isinstance(value, dict):
            redacted_data[key] = redact_pii(value, patient_name)
        elif isinstance(value, list):
            redacted_data[key] = [
                redact_text_pii(item, patient_name) if isinstance(item, str)
                else redact_pii(item, patient_name) if isinstance(item, dict)
                else item
                for item in value
            ]
        else:
            redacted_data[key] = value
            
    return redacted_data