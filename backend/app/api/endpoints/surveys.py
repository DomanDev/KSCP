from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status, BackgroundTasks
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified

from app.api.deps import get_db, get_current_user
from app.core.ai import generate_care_plan_content
from app.db.session import SessionLocal
from app.models.care_plan import CarePlan
from app.models.survey import Survey
from app.models.user import User
from app.schemas.survey import SurveyUpdateRequest
from app.utils.privacy import redact_pii

router = APIRouter()

# =====================================================================
# 1. 설문조사 섹션별 임시 저장 API (PATCH)
# =====================================================================
@router.patch("/{user_id}", status_code=status.HTTP_200_OK)
def update_survey_section(
    user_id: UUID, 
    req: SurveyUpdateRequest, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # SECURITY [2026-05-27]: BOLA 방어.
    if current_user.id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="다른 사용자의 설문 데이터에 접근할 수 없습니다."
        )
    
    survey = db.query(Survey).filter(
        Survey.user_id == user_id, 
        Survey.status == "IN_PROGRESS"
    ).first()
    
    # 🌟 수정 포인트: 404 에러를 뱉는 대신, 빈 설문지를 즉시 생성(Insert)합니다.
    if not survey:
        survey = Survey(
            user_id=user_id,
            status="IN_PROGRESS",
            responses={}, # 빈 JSONB 객체
            version=0
        )
        db.add(survey)
        db.commit()
        db.refresh(survey) # 생성된 빈 설문지를 가져와서 아래 로직(Update)을 계속 진행합니다.
        
    # CONCURRENCY [2026-05-27]: 낙관적 락(Optimistic Lock)
    if survey.version != req.expected_version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, 
            detail="데이터 충돌이 발생했습니다. 최신 상태로 동기화 후 다시 시도해 주세요."
        )
        
    try:
        # JSONB 데이터 업데이트
        survey.responses[req.section_name] = req.section_data
        flag_modified(survey, "responses")
        survey.version += 1
        
        db.commit()
        db.refresh(survey)
        
        return {
            "survey_id": survey.id,
            "new_version": survey.version,
            "message": "설문 응답이 성공적으로 임시 저장되었습니다."
        }
        
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail="서버 내부 오류로 인해 설문 저장에 실패했습니다. 잠시 후 다시 시도해 주세요."
        )


# =====================================================================
# 2. 백그라운드 비동기 AI 처리 워커 함수 (Non-API)
# =====================================================================
async def process_ai_care_plan(care_plan_id: UUID, raw_responses: dict):
    # BACKGROUND WORKER [2026-05-27]: 메인 스레드와 분리된 독립적 DB 세션을 수동으로 개방합니다.
    db = SessionLocal()
    try:
        plan = db.query(CarePlan).filter(CarePlan.id == care_plan_id).first()
        if plan:
            # ZERO-TRUST [2026-05-27]: 외부 LLM API로 데이터를 송신하기 전, 민감한 PII(식별 정보) 강제 마스킹
            safe_data = redact_pii(raw_responses)
            
            # AI 모델 연동 및 마크다운 컨텐츠 생성 (지수 백오프 재시도 적용됨)
            ai_content = await generate_care_plan_content(safe_data)
            
            plan.original_content = ai_content
            plan.status = "COMPLETED"
            db.commit()
    except Exception as e:
        # 실패 시 상태값을 FAILED로 변경하여 데드락이나 무한 대기를 방지합니다.
        if plan:
            plan.status = "FAILED"
            db.commit()
    finally:
        db.close()


# =====================================================================
# 3. 설문조사 최종 제출 및 AI 플랜 생성 요청 API (POST)
# =====================================================================
@router.post("/{user_id}/submit", status_code=status.HTTP_200_OK)
async def submit_survey_and_generate_plan(
    user_id: UUID, 
    background_tasks: BackgroundTasks, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # SECURITY [2026-05-27]: BOLA 방어
    if current_user.id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="다른 사용자의 설문 데이터에 접근할 수 없습니다."
        )

    survey = db.query(Survey).filter(
        Survey.user_id == user_id, 
        Survey.status == "IN_PROGRESS"
    ).first()
    
    if not survey:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, 
            detail="제출할 설문이 없습니다."
        )

    # 1. 설문조사 동결 (상태를 변경하여 제출 후 추가 수정 차단)
    survey.status = "SUBMITTED"
    
    # 2. AI 분석 결과 저장을 위한 빈 껍데기 레코드(PENDING) 선행 생성
    new_plan = CarePlan(
        user_id=user_id, 
        survey_id=survey.id,
        original_content="" # 🌟 수정 포인트: DB 에러를 막기 위해 null 대신 빈 문자열 삽입
    )
    db.add(new_plan)
    db.commit()
    
    # 3. 비동기 백그라운드 태스크에 AI 무거운 연동 작업을 던짐 (클라이언트 대기 시간 0초화)
    background_tasks.add_task(process_ai_care_plan, new_plan.id, survey.responses)
    
    return {
        "message": "설문이 최종 제출되었습니다. AI가 맞춤형 케어 플랜을 생성 중입니다 (약 10~15초 소요).",
        "care_plan_id": new_plan.id,
        "status": "PENDING"
    }