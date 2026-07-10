from uuid import UUID
import uuid as _uuid_module
from datetime import datetime
import os
import json

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from dotenv import load_dotenv

from app.api.deps import get_db, require_admin
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.schemas.ai_report import AIReportAdminDetail, AIReportAdminRead, AIReportAdminSummary

load_dotenv()
router = APIRouter()

# 1단계: 보호자 및 관리자 공용 스케줄 초안 인서트 엔드포인트
@router.post(
    "/from-response/{response_id}",
    response_model=AIReportAdminRead,
    status_code=status.HTTP_201_CREATED,
)
def create_pending_ai_report_from_response(
    response_id: UUID,
    request: Request,
    db: Session = Depends(get_db)
) -> AIReportAdminRead:

    survey = db.execute(
        text("SELECT id, user_id FROM survey_responses WHERE id = :res_id LIMIT 1"),
        {"res_id": response_id}
    ).fetchone()

    if not survey:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="해당 환자에게 바인딩된 설문 데이터(survey_responses)가 존재하지 않습니다."
        )

    exists = db.execute(
        text("SELECT id FROM ai_reports WHERE survey_response_id = :survey_res_id AND generation_status = 'PENDING' LIMIT 1"),
        {"survey_res_id": survey[0]}
    ).fetchone()
    
    if exists:
        report = db.query(AIReport).filter(AIReport.id == exists[0]).first()
        return AIReportAdminRead.model_validate(report)

    report = AIReport()
    report.id = _uuid_module.uuid4()        
    report.survey_response_id = survey[0]  
    report.user_id = survey[1]             
    report.provider = "openai"
    report.model_name = "gpt-4o-mini"
    report.prompt_version = "care_report_v2"
    report.generation_status = AIReportGenerationStatus.PENDING.value

    db.add(report)
    db.commit()
    db.refresh(report)
    return AIReportAdminRead.model_validate(report)


# 2단계: 환자 ID 기준 보고서 이력 조회
@router.get("/by-patient/{user_id}", response_model=list[AIReportAdminRead])
def get_latest_ai_report_by_patient_id(
    user_id: UUID,
    db: Session = Depends(get_db)
) -> list[AIReportAdminRead]:
    reports = (
        db.query(AIReport)
        .filter((AIReport.survey_response_id == user_id) | (AIReport.user_id == user_id))
        .order_by(AIReport.created_at.desc())
        .all()
    )
    return [AIReportAdminRead.model_validate(r) for r in reports]


# 3단계: 승인 시 report_revisions 테이블에 결과 데이터 강제 적재 라우터
@router.post("/{report_id}/approve", response_model=AIReportAdminDetail)
def approve_pending_ai_report(
    report_id: UUID,
    db: Session = Depends(get_db),
    _current_admin = Depends(require_admin)
) -> AIReportAdminDetail:
    from openai import OpenAI
    
    report = db.query(AIReport).filter(AIReport.id == report_id).first()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="대상 AI 보고서를 찾을 수 없습니다.")

    result = db.execute(
        text("SELECT answers FROM survey_responses WHERE id = :survey_response_id"),
        {"survey_response_id": report.survey_response_id}
    ).fetchone()
    
    if not result or not result[0]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="설문 본문 내용이 부재하여 프롬프트를 빌드할 수 없습니다.")
        
    master_data = result[0] if isinstance(result[0], dict) else json.loads(result[0])

    profile = master_data.get("profile", master_data)
    adl = master_data.get("adl", {})
    iadl = master_data.get("iadl", {})
    meds_list = master_data.get("meds", [])
    meds_text = "\n".join([f"- {m}" for m in meds_list]) if meds_list else "- 등록된 정기 복용 약물 없음"
    treatments = master_data.get("treatments", [])
    routine = master_data.get("routine", {})
    behavior = master_data.get("behavior", {})
    clean_notes = master_data.get("clean_notes", master_data.get("memo", "특이 사항 없음"))

    # AI프롬프트 내용 (필요 시 수정)
    master_prompt = f"""
    당신은 노인 및 환자의 기능 평가 지표를 완벽히 해석하여 프리미엄 케어 리포트를 설계하는 최고 수준의 'VIP 전문 홈케어 돌봄 디자이너'입니다.
    입력된 다음 마스터 데이터를 철저히 분석하여 컴포넌트 퀄리티가 극대화된 [VIP 돌봄 계획서]와 [주간 상세 스케줄]을 누락 없이 동시에 생성하십시오.

    [마스터 데이터 정보]
    1. 기본 정보 및 건강 상태
    - 신체 스펙: {profile.get('height', '비공개')}cm / {profile.get('weight', '비공개')}kg (혈액형: {profile.get('blood_type', '미검사')})
    - 주 진단명 및 병력: {profile.get('diagnosis', '만성 질환')}
    - 알러지: {profile.get('allergies', '없음')}
    - 등급/보험: 장기요양 [{profile.get('care_grade', '등급외')}] / 보험 유형 [{profile.get('insurance_type', '일반')}]
    - 인지 상태: {profile.get('cognitive_status', '정상')}
    - 의식 수준: {profile.get('consciousness_level', '명료')}
    - 이동 유형: {profile.get('mobility_type', '보행 가능')}
    - 식이 유형: {profile.get('meal_type', '일반식')}

    2. ADL / IADL 기능 평가 (독립 | 부분 보조 | 완전 보조)
    - ADL: 식사[{adl.get('식사', '독립')}], 목욕/세면[{adl.get('목욕_세면', '독립')}], 착탈의[{adl.get('착탈의', '독립')}], 화장실[{adl.get('화장실', '독립')}], 이동[{adl.get('이동', '독립')}], 체위변경[{adl.get('체위변경', '독립')}]
    - IADL: 전화[{iadl.get('전화사용', '독립')}], 장보기[{iadl.get('장보기', '독립')}], 식사준비[{iadl.get('식사준비', '독립')}], 집안일[{iadl.get('집안일', '독립')}], 세탁[{iadl.get('세탁', '독립')}], 교통이용[{iadl.get('교통수단이용', '독립')}], 약관리[{iadl.get('약관리', '독립')}], 재정관리[{iadl.get('재정관리', '독립')}]

    3. 복약 및 특수 처치 항목
    - 복용 약물 목록:
    {meds_text}
    - 특수 투약/처치 필요 항목: {', '.join(treatments) if treatments else '없음'}

    4. 일상 시간선 및 인지 행동
    - 기본 시간선: 기상 [{routine.get('wake_time', '07:00')}] / 취침 [{routine.get('sleep_time', '22:00')}]
    - 식사 제한: {routine.get('meal_restriction', '없음')}
    - 의사소통 상태: {behavior.get('communication', '원활')}
    - **문제 행동 (중요 경고 항목)**: {', '.join(behavior.get('problem_behaviors', [])) if behavior.get('problem_behaviors') else '없음'}
    
    5. 최근 실시간 케어 서술 기록:
    {clean_notes}

    [VIP 리포트 생성 표준 지침]:
    1. 모든 텍스트는 의료 행위를 철저히 배제하고 간병인이 수행할 수 있는 '비의료적 생활 보조 및 안전 케어' 관점으로만 작성하세요.
    2. 환자의 실명은 '환자_X' 또는 '어르신'으로 통일해 서술하십시오.
    3. ADL/IADL 평가 중 '부분 보조' 또는 '완전 보조' 항목은 스케줄 내 '필수' 혹은 '권장'으로 격상 배치해야 합니다.
    """

    client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        response_format={"type": "json_object"},
        messages=[
            {
                "role": "system", 
                "content": """너는 프리미엄 실버 타임라인 라우팅을 담당하는 전문 아키텍트다.
                반드시 아래 명시된 정확한 JSON 트리 규격으로만 답변해야 하며, 마크다운 따옴표나 외부 문자열은 절대 금지한다.
                
                {
                  "weeklySchedule": [
                    {
                      "day": "월요일",
                      "tasks": [
                        {
                          "time": "08:00–09:00",
                          "category": "식사 · 영양",
                          "title": "아침 식사 보조",
                          "detail": "간병인이 수행할 구체적인 행동 내용 기술",
                          "reason": "필수 행동 요령 꿀팁 기술",
                          "priority": "필수"
                        }
                      ]
                    },
                    { "day": "화요일", "tasks": [] },
                    { "day": "수요일", "tasks": [] },
                    { "day": "목요일", "tasks": [] },
                    { "day": "금요일", "tasks": [] },
                    { "day": "토요일", "tasks": [] },
                    { "day": "일요일", "tasks": [] }
                  ],
                  "vipPlan": {
                    "title": "Premium Home Caregiver Guide & Plan",
                    "subtitle": "어르신 전담 간병인을 위한 VIP 돌봄 계획서",
                    "clinicalPurpose": ["방향성 문장 1", "방향성 문장 2", "방향성 문장 3"],
                    "keyCareRisks": ["리스크 문장 1", "리스크 문장 2", "리스크 문장 3"]
                  }
                }
                
                주의: weeklySchedule 배열에는 7일간의 데이터가 오브젝트 형태로 완벽히 채워져 있어야 한다. priority 값은 '필수', '권장', '선택' 중 하나여야 한다."""
            },
            {
                "role": "user", 
                "content": master_prompt
            }
        ]
    )
    
    ai_raw_text = response.choices[0].message.content.strip()
    parsed_json = json.loads(ai_raw_text)
    
    # 1. 기존 ai_reports 테이블의 데이터 상태값 업데이트
    report.original_result = parsed_json
    report.generation_status = AIReportGenerationStatus.GENERATED.value
    report.generated_at = datetime.utcnow()
    report.prompt_input_summary = {
        "patient_name": profile.get("name", "어르신"), 
        "diagnosis": profile.get("diagnosis", "진단 요약")
    }
    db.flush()

    # 2. report_revisions 테이블에 관리자 승인 완료 튜플 명시적 인서트 생성
    revision_id = _uuid_module.uuid4()
    admin_id = _current_admin.id if hasattr(_current_admin, 'id') else None
    
    db.execute(
        text("""
            INSERT INTO report_revisions (
                id, ai_report_id, survey_response_id, user_id, 
                revised_result, revision_note, review_status, 
                reviewed_by, approved_by, reviewed_at, approved_at, 
                created_at, updated_at
            ) VALUES (
                :id, :ai_report_id, :survey_response_id, :user_id, 
                :revised_result, :revision_note, :review_status, 
                :reviewed_by, :approved_by, :now, :now, 
                :now, :now
            )
        """),
        {
            "id": revision_id,
            "ai_report_id": report.id,
            "survey_response_id": report.survey_response_id,
            "user_id": report.user_id,
            "revised_result": json.dumps(parsed_json, ensure_ascii=False),
            "revision_note": "AI 스케줄 자동 생성 및 관리자 승인 적재",
            "review_status": "APPROVED",
            "reviewed_by": admin_id,
            "approved_by": admin_id,
            "now": datetime.utcnow()
        }
    )
    
    db.commit()
    db.refresh(report)
    return report

@router.get("", response_model=list[AIReportAdminSummary])
def list_ai_reports(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    generation_status: AIReportGenerationStatus | None = None,
    user_id: UUID | None = None,
    survey_response_id: UUID | None = None,
    db: Session = Depends(get_db),
    _current_admin = Depends(require_admin),
) -> list[AIReportAdminSummary]:
    from app.services.ai_report_service import AIReportService
    reports = AIReportService.list_reports(db, skip=skip, limit=limit, generation_status=generation_status, user_id=user_id, survey_response_id=survey_response_id)
    return [AIReportAdminSummary.model_validate(report) for report in reports]

@router.get("/{report_id}", response_model=AIReportAdminDetail)
def get_ai_report_detail(report_id: UUID, db: Session = Depends(get_db), _current_admin = Depends(require_admin)) -> AIReportAdminDetail:
    report = db.query(AIReport).filter(AIReport.id == report_id).first()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AI report not found.")
    return AIReportAdminDetail.model_validate(report)
