# tests/test_surveys.py
from fastapi.testclient import TestClient
from app.main import app
import uuid

client = TestClient(app)

def test_survey_upsert_and_submit():
    """
    [테스트 시나리오]
    1. 새 유저로 회원가입하여 진짜 DB 레코드와 토큰을 발급받는다.
    2. 빈 설문지에 데이터를 임시 저장(PATCH)하면 200 OK가 떨어지는가?
    3. 그 설문을 최종 제출(POST)하면 AI 대기 상태(PENDING)와 200 OK가 떨어지는가?
    """
    
    # 1. 🌟 진짜 유저 생성 (DB 외래키 에러 방지)
    test_email = f"test_{uuid.uuid4()}@example.com"
    test_phone = f"010{str(uuid.uuid4().int)[:8]}" # 전화번호 중복 방지
    
    signup_response = client.post(
        "/api/users/start",
        json={
            "name": "자동화테스터",
            "dob": "1990-01-01",
            "phone": test_phone,
            "email": test_email,
            "provider": "local",
            "password": "testpassword123"
        }
    )
    assert signup_response.status_code == 201, "회원가입 실패"
    
    user_data = signup_response.json()
    real_user_id = user_data["user_id"]
    token = user_data["access_token"]
    
    # 문지기를 통과하기 위한 진짜 신분증(헤더) 장착
    headers = {"Authorization": f"Bearer {token}"}

    # 2. 임시 저장 (Upsert 로직 검증)
    patch_response = client.patch(
        f"/api/surveys/{real_user_id}",
        headers=headers,
        json={
            "section_name": "basic_health",
            "section_data": {"height": 175, "weight": 70},
            "expected_version": 0
        }
    )
    assert patch_response.status_code == 200
    assert patch_response.json()["message"] == "설문 응답이 성공적으로 임시 저장되었습니다."

    # 3. 최종 제출 및 백그라운드 워커 호출 검증
    submit_response = client.post(
        f"/api/surveys/{real_user_id}/submit",
        headers=headers
    )
    
    assert submit_response.status_code == 200
    assert submit_response.json()["status"] == "PENDING"