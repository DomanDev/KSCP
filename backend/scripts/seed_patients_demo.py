import os
import sys
import random
import uuid
from datetime import date

# 현재 디렉터리를 PYTHONPATH에 추가
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db.session import SessionLocal
from app.models.patient import Patient
from app.models.user import User
from app.models.survey import Survey, SurveyResponse

def generate_patients_data():
    db = SessionLocal()
    
    try:
        # 1. 현재 화면에 로그인된 보호자 계정 찾기
        guardian = db.query(User).filter(User.name.like("%보호자%")).first()
        if not guardian:
            guardian = db.query(User).first()
            
        if not guardian:
            print("❌ DB에 유저가 존재하지 않습니다.")
            return

        print(f"👤 찾은 보호자: {guardian.name} (ID: {guardian.id})")

        # 2. 기존 환자 및 설문 응답 삭제 (초기화)
        print("🧹 기존 환자 및 설문 응답 데이터를 정리 중입니다...")
        existing_patients = db.query(Patient).filter(Patient.guardian_id == guardian.id).all()
        existing_patient_ids = [p.id for p in existing_patients]

        if existing_patient_ids:
            db.query(SurveyResponse).filter(SurveyResponse.patient_id.in_(existing_patient_ids)).delete(synchronize_session=False)
            db.query(Patient).filter(Patient.id.in_(existing_patient_ids)).delete(synchronize_session=False)
            db.commit()

        # 3. 활성화된 설문 가져오기
        active_survey = db.query(Survey).filter(Survey.is_active == True).first()
        if not active_survey:
            print("❌ 활성화된 설문이 없습니다. scripts.seed_dev를 먼저 실행해 주세요.")
            return

        print(f"📋 사용할 활성 설문: {active_survey.title} (ID: {active_survey.id})")
        print("🚀 30명의 다변화된 환자 데이터 생성을 시작합니다...")

        first_names = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임"]
        last_names = ["순자", "영희", "정숙", "영자", "옥자", "복순", "만수", "철수", "영식", "창식", "덕배", "성호"]
        
        genders = ["M", "F"]
        relations = ["부모", "자녀", "배우자", "친척"]
        care_levels = ["1등급", "2등급", "3등급", "4등급", "5등급", "인지지원등급"]
        
        cognitive_options = ["정상", "경증 치매", "중등도 치매", "중증 치매", "섬망"]
        mobility_options = ["자립 보행", "지팡이 보행", "휠체어 이동", "침상 생활(와상)"]
        
        diagnoses = [
            "뇌졸중 후유증, 고혈압",
            "알츠하이머형 치매",
            "파킨슨병, 당뇨",
            "대퇴부 골절, 관절염",
            "혈관성 치매, 만성 고혈압",
            "노환 및 기력 저하"
        ]

        time_slots = [
            {"start": "08:00", "end": "12:00", "type": "오전"},
            {"start": "13:00", "end": "17:00", "type": "오후"},
            {"start": "09:00", "end": "18:00", "type": "주간 풀타임"},
            {"start": "20:00", "end": "08:00", "type": "야간 케어"}
        ]

        created_count = 0

        for i in range(1, 31):
            name = random.choice(first_names) + random.choice(last_names)
            gender = random.choice(genders)
            age = random.randint(68, 92)
            birth_year = 2026 - age
            
            cog = random.choice(cognitive_options)
            mob = random.choice(mobility_options)
            diag = random.choice(diagnoses)
            care_lvl = random.choice(care_levels)
            slot = random.choice(time_slots)

            requires_suction = random.choice([True, False, False])
            requires_position_change = mob == "침상 생활(와상)"
            prefer_same_gender = random.choice([True, False])
            
            profile_data = {
                "care_level": care_lvl,
                "preferred_schedule": slot,
                "requires_suction": requires_suction,
                "requires_position_change": requires_position_change,
                "prefer_same_gender_caregiver": prefer_same_gender,
                "location": {
                    "latitude": round(37.4 + random.uniform(0.01, 0.2), 6),
                    "longitude": round(126.8 + random.uniform(0.01, 0.3), 6)
                },
                "special_notes": "식사 보조 필요" if random.choice([True, False]) else "소통 원활"
            }

            # 1) Patient 생성 (보호자 계정에 바인딩)
            patient = Patient(
                guardian_id=guardian.id,
                name=f"{name}(테스트{i})",
                birth_date=date(birth_year, random.randint(1, 12), random.randint(1, 28)),
                gender=gender,
                relation=random.choice(relations),
                phone=f"010-{random.randint(1000,9999)}-{random.randint(1000,9999)}",
                diagnosis=diag,
                cognitive_status=cog,
                mobility_status=mob,
                address=f"서울특별시 관악구 신림동 {random.randint(100, 999)}번지",
                memo=f"자동 생성된 테스트 환자 #{i}",
                care_status="REGISTERED",
                profile=profile_data
            )
            
            db.add(patient)
            db.flush()

            # 2) SurveyResponse 생성 (user_id 추가)
            survey_response = SurveyResponse(
                survey_id=active_survey.id,
                user_id=guardian.id,
                patient_id=patient.id,
                status="SUBMITTED",
                answers={
                    "q1_care_level": care_lvl,
                    "q2_cognitive": cog,
                    "q3_mobility": mob,
                    "q4_schedule": slot["type"],
                    "q5_suction": "필요" if requires_suction else "불필요"
                }
            )
            db.add(survey_response)
            created_count += 1

        db.commit()
        print(f"🎉 보호자({guardian.name}) 앞으로 총 {created_count}명의 환자 데이터 생성 완료!")

    except Exception as e:
        db.rollback()
        print(f"❌ 데이터 생성 실패: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    generate_patients_data()