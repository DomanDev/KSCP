# app/models/verification.py
from sqlalchemy import Column, Integer, String, DateTime
from datetime import datetime
from app.db.base_class import Base

class VerificationCode(Base):
    __tablename__ = "verification_codes"

    id = Column(Integer, primary_key=True, index=True)
    
    # 🌟 인서트 경합 방지를 위해 unique=True 적용
    target = Column(String, unique=True, index=True, nullable=False) 
    
    code = Column(String, nullable=False)
    
    # 보안 방어벽용 컬럼들
    attempts = Column(Integer, default=0, nullable=False)
    daily_request_count = Column(Integer, default=0, nullable=False)
    
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)
    expires_at = Column(DateTime, nullable=False)