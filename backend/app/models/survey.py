from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, func
from sqlalchemy.dialects.postgresql import UUID, JSONB
import uuid
from app.db.base_class import Base

class Survey(Base):
    __tablename__ = "surveys"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    
    # 외래 키를 설정하여 유저가 삭제될 때 관련된 설문 데이터도 함께 지워지도록(CASCADE) 무결성 유지함.
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    
    # 설문 문항이 빈번하게 추가/수정될 수 있는 비즈니스 요구사항을 수용하기 위해 PostgreSQL JSONB를 채택함.
    # 이를 통해 DB 마이그레이션 없이 유연한 데이터 적재가 가능함.
    responses = Column(JSONB, default=dict, nullable=False)
    
    # 다중 기기 접속이나 네트워크 지연으로 인한 설문 데이터 덮어쓰기(Lost Update)를 방지하기 위해 
    # 낙관적 락(Optimistic Lock) 패턴의 기준이 되는 버저닝 필드를 추가함.
    version = Column(Integer, default=1, nullable=False)
    
    status = Column(String, default="IN_PROGRESS", nullable=False) # IN_PROGRESS, SUBMITTED
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())