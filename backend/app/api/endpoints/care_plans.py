from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from uuid import UUID

from app.api.deps import get_db, get_current_user
from app.models.care_plan import CarePlan
from app.models.user import User

router = APIRouter()

@router.get("/{plan_id}", status_code=status.HTTP_200_OK)
def get_care_plan(
    plan_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    plan = db.query(CarePlan).filter(CarePlan.id == plan_id).first()
    
    if not plan:
        raise HTTPException(status_code=404, detail="케어 플랜을 찾을 수 없습니다.")
        
    # SECURITY: 남의 케어 플랜을 훔쳐보지 못하게 BOLA 방어
    if plan.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="접근 권한이 없습니다.")
        
    return {
        "care_plan_id": plan.id,
        "status": plan.status,
        "content": plan.original_content if plan.status == "COMPLETED" else None
    }