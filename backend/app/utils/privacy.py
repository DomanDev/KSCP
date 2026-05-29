import re
from typing import Any, Dict

def redact_pii(data: Dict[str, Any]) -> Dict[str, Any]:
    # SECURITY [2026-04-14]: HIPAA 준수를 위해 설문 응답(JSONB) 내부의 텍스트를 순회하며 
    # 전화번호나 이메일 형태의 문자열을 강제로 [REDACTED] 처리합니다.
    redacted_data = {}
    
    email_pattern = re.compile(r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+')
    phone_pattern = re.compile(r'\b010[-.]?\d{4}[-.]?\d{4}\b')
    
    for key, value in data.items():
        if isinstance(value, str):
            value = email_pattern.sub('[REDACTED_EMAIL]', value)
            value = phone_pattern.sub('[REDACTED_PHONE]', value)
            redacted_data[key] = value
        elif isinstance(value, dict):
            redacted_data[key] = redact_pii(value)
        else:
            redacted_data[key] = value
            
    return redacted_data