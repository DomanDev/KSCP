# 파일 위치: app/core/config.py
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    # SECURITY [2026-04-14]: 데이터베이스 연결 주소. 누락 시 DB 연결 불가로 간주하여 즉시 기동을 중단함.
    DATABASE_URL: str

    # SECURITY [2026-04-14]: HIPAA 준수를 위한 PII 암복호화용 마스터 키 (AES-256용).
    # 코드에 절대 하드코딩하지 않고 시스템 환경 변수에서 주입받아 탈취 리스크를 원천 차단함.
    ENCRYPTION_KEY: str

    # PERFORMANCE & SECURITY [2026-04-14]: 이메일/전화번호 단방향 해시(Blind Index) 생성 시
    # 레인보우 테이블 공격을 방지하기 위해 섞어주는 난수 소금(Salt) 값.
    HASH_SALT: str

    # SECURITY [2026-04-14]: JWT 토큰 서명용 비밀키. 
    # 이 값이 노출되면 누구나 관리자 토큰을 위조할 수 있으므로 무조건 로드되어야 하는 필수 값으로 지정함.
    SECRET_KEY: str

    # SECURITY [2026-04-14]: 토큰 탈취 시 피해를 줄이기 위해 기본 만료 시간을 30분으로 짧게 강제함.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    # ENVIRONMENT [2026-04-14]: Pydantic V2 방식. 실행 위치에 상관없이 최상단 .env 파일을 읽도록 강제함.
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    AI_PROVIDER: str = "placeholder"
    AI_MODEL_NAME: str = "replace-with-provider-model"
    AI_PROMPT_VERSION: str = "care_report_v1"
    AI_PROVIDER_TIMEOUT_SECONDS: int = 180
    OPENAI_API_KEY: str = ""

    EMAIL_PROVIDER: str = "placeholder"
    EMAIL_FROM_ADDRESS: str = "replace-with-local-sender@example.com"
    EMAIL_PROVIDER_TIMEOUT_SECONDS: int = 30
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""

    environment: str = "prod"
    allowed_origins: str = ""

# SINGLETON [2026-04-14]: 앱 전체에서 단 하나의 설정 인스턴스만 공유하여 메모리 낭비를 막고 일관성을 유지함.
# 이 줄이 실행되는 순간 .env 파일을 검증하며, 실패 시 에러를 던짐.
settings = Settings()
