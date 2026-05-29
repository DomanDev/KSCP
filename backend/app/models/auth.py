from sqlalchemy import Column, String, DateTime, func
from sqlalchemy.dialects.postgresql import UUID
import uuid
from app.db.base_class import Base

class VerificationCode(Base):
    __tablename__ = "verification_codes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    
    # 보안 및 성능 보장: 이메일과 전화번호 모두 이 컬럼에 저장되며, 
    # 빠른 조회를 위해 인덱스를 걸어 검증 시 DB 부하를 최소화함.
    target = Column(String, index=True, nullable=False)
    
    # 데이터 무결성: 암호화하지 않은 6자리 평문 코드를 저장하되, 
    # 짧은 TTL(3분)과 사용 즉시 삭제 로직을 결합하여 탈취 위험을 낮춤.
    code = Column(String, nullable=False)
    
    # 인프라 최적화: Redis의 TTL 기능을 PostgreSQL에서 흉내 내기 위해 만료 시간 컬럼을 도입(redis 사용 여부가 확실하지 않기에)
    # 쿼리 시 항상 이 시간을 현재 시간(NOW)과 비교하여 만료된 코드를 걸러냄.
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())