# KSCP
한국IT직업전문학교-SIERRA 산학협력프로젝트


# 산학 프로젝트 DB

각자 로컬 환경의 pgAdmin에서 sierra_db를 생성한 후, 최하단의 [3. 로컬 DB 초기화 및 목데이터 쿼리] 코드를 복사하여 Query Tool에서 실행하시면 테스트 가능합니다.

---

### 1. 시스템 아키텍처 및 데이터 흐름 개요

* 1. 설문조사 완료 : 사용자가 가입 시 제출한 인적 사항 및 종합 건강 상태/ADL 지표가 patients 테이블에 저장.
* 2. 돌봄 일지 누적 : 간병인이 실시간으로 입력하는 서술형 노트가 환자 ID를 기반으로 care_logs 테이블에 저장.
* 3. AI 파이프라인 가동 : GPTCareEngine이 위 두 테이블의 데이터를 긁어와 LangChain/OpenAI 기반 RAG 연산을 수행한 후, 구조화된 케어 리포트와 주간 스케줄을 ai_reports 테이블에 실시간으로 저장.

---

### 2. 테이블 스펙

#### 1. patients 테이블 (환자 종합 설문 정보)
* 데모 사이트 기반 개인정보 배제형 데이터셋

| 컬럼명 | 데이터 타입 | 제약 조건 | 설명 / 예시 |
| :--- | :--- | :--- | :--- |
| **id** | SERIAL | PRIMARY KEY | 환자 고유 식별 번호 (자동 증가) |
| **blood_type** | VARCHAR(10) | - | 혈액형 (예: 'A+', 'O-') |
| **height** | INT | - | 키 (cm 단위) |
| **weight** | INT | - | 몸무게 (kg 단위) |
| **diagnosis** | TEXT | - | 주 진단명 및 기타 병력 (예: '알츠하이머형 치매, 만성 고혈압') |
| **allergies** | TEXT | - | 알러지 유무 및 항목 |
| **insurance_type** | VARCHAR(50) | - | 의료보험 종류 (예: '건강보험 일반', '의료급여') |
| **care_grade** | VARCHAR(50) | - | 장기요양 등급 (예: '장기요양 3등급') |
| **hospital_info** | VARCHAR(100) | - | 자주 다니는 병원명 및 주치의 정보 |
| **cognitive_status** | VARCHAR(50) | - | 인지 상태 (정상 \| 경도 인지 장애 \| 경도 치매 등) |
| **consciousness_level**| VARCHAR(50) | - | 의식 수준 (명료 \| 혼돈 \| 반혼수) |
| **mobility_type** | VARCHAR(50) | - | 이동 유형 (독립보행 \| 지팡이 \| 보행기/워커 \| 휠체어 \| 와상) |
| **meal_type** | VARCHAR(50) | - | 식이 유형 (일반식 \| 죽/다진 \| 유동식 \| 당뇨식 등) |
| **adl_evaluation** | JSONB | - | 일상생활 수행능력 6개 항목 (식사, 목욕 등 독립/부분/완전 보조 구조) |
| **iadl_evaluation** | JSONB | - | 도구적 일상생활 수행능력 8개 항목 (장보기, 약관리 등 독립/부분/완전 보조 구조) |
| **medications** | JSONB | - | 복약 목록 (약 이름, 용량, 복용시간, 식전/후, 주의사항 오브젝트 배열) |
| **special_treatments** | VARCHAR(255)[]| - | 특수 투약 및 처치 체크 항목 (배열 형태: 인슐린, 드레싱 등) |
| **medical_history** | JSONB | - | 최근 의료 이력 (1년 내 입원/수술 여부, 진료 주기 등) |
| **wake_time** | VARCHAR(10) | - | 하루 일과 중 기상 시간 (예: '07:00') |
| **sleep_time** | VARCHAR(10) | - | 하루 일과 중 취침 시간 (예: '21:30') |
| **meal_restriction** | VARCHAR(255)[]| - | 식사 및 영양 식이 제한 목록 (배열 형태: 저염, 당뇨 등) |
| **communication** | VARCHAR(50) | - | 의사소통 상태 (원활 \| 느림 \| 단어만 \| 불가능 \| 몸짓) |
| **problem_behaviors** | VARCHAR(255)[]| - | 문제 행동 체크리스트 (배열 형태: 배회, 야간 각성, 반복 질문 등) |
| **created_at** | TIMESTAMP | DEFAULT NOW()| 데이터 최초 생성 일시 |

#### 2. care_logs 테이블 (실시간 돌봄 서술 기록)
* 일일 간병 과정에서 누적되는 비정형 데이터 보관

| 컬럼명 | 데이터 타입 | 제약 조건 | 설명 |
| :--- | :--- | :--- | :--- |
| **id** | SERIAL | PRIMARY KEY | 일지 고유 번호 |
| **patient_id** | INT | FOREIGN KEY | `patients.id` 참조 (외래키, 환자 삭제 시 연쇄 삭제) |
| **log_content** | TEXT | NOT NULL | 실시간 돌봄 서술 내용 (예: '새벽에 자해 위험 행동 관찰됨') |
| **created_at** | TIMESTAMP | DEFAULT NOW()| 일지 작성 일시 |

#### 3. ai_reports 테이블 (AI 생성 통합 케어 리포트)
* Pydantic 정형화 스펙으로 추출된 헬스케어 리포트 및 주간 타임라인 최종 결과물 저장

| 컬럼명 | 데이터 타입 | 제약 조건 | 설명 |
| :--- | :--- | :--- | :--- |
| **id** | SERIAL | PRIMARY KEY | 리포트 고유 번호 |
| **patient_id** | INT | FOREIGN KEY | `patients.id` 참조 (외래키) |
| **clinical_goals** | JSONB | NOT NULL | 임상적 근거 및 케어 방향성 3가지 (문장 배열) |
| **key_risks** | JSONB | NOT NULL | 낙상/문제행동 등 치명적 위험 요소 (문장 배열) |
| **action_plans** | JSONB | NOT NULL | 보호자/간병인 현장 행동 가이드라인 (문장 배열) |
| **goals** | JSONB | NOT NULL | 단기/장기 정서적 지향점 목표 (문장 배열) |
| **weekly_schedules** | JSONB | NOT NULL | 월~일 전체 요일별 시간대 상세 루틴 배열 데이터 |
| **created_at** | TIMESTAMP | DEFAULT NOW()| AI 리포트 생성 및 실시간 적재 일시 |

---

### 3. 로컬 DB 초기화 및 목데이터 쿼리

아래 쿼리 스크립트를 전체 복사하여 pgAdmin의 Query Tool에 붙여넣은 뒤, F5 키를 눌러 실행. 
(기존 테이블이 존재할 경우 깔끔하게 날리고 재생성 및 1번 샘플 환자 적재가 자동 수행됨.)

```sql
-- 1. 기존 테이블 의존성 제거 후 삭제
DROP TABLE IF EXISTS ai_reports CASCADE;
DROP TABLE IF EXISTS care_logs CASCADE;
DROP TABLE IF EXISTS patients CASCADE;

-- 2. patients 테이블 생성
CREATE TABLE patients (
    id SERIAL PRIMARY KEY,
    blood_type VARCHAR(10),
    height INT,
    weight INT,
    diagnosis TEXT,
    allergies TEXT,
    insurance_type VARCHAR(50),
    care_grade VARCHAR(50),
    hospital_info VARCHAR(100),
    cognitive_status VARCHAR(50),
    consciousness_level VARCHAR(50),
    mobility_type VARCHAR(50),
    meal_type VARCHAR(50),
    adl_evaluation JSONB,
    iadl_evaluation JSONB,
    medications JSONB,
    special_treatments VARCHAR(255)[],
    medical_history JSONB,
    wake_time VARCHAR(10),
    sleep_time VARCHAR(10),
    meal_restriction VARCHAR(255)[],
    communication VARCHAR(50),
    problem_behaviors VARCHAR(255)[],
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. care_logs 테이블 생성
CREATE TABLE care_logs (
    id SERIAL PRIMARY KEY,
    patient_id INT REFERENCES patients(id) ON DELETE CASCADE,
    log_content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. ai_reports 테이블 생성
CREATE TABLE ai_reports (
    id SERIAL PRIMARY KEY,
    patient_id INT REFERENCES patients(id) ON DELETE CASCADE,
    clinical_goals JSONB NOT NULL,
    key_risks JSONB NOT NULL,
    action_plans JSONB NOT NULL,
    goals JSONB NOT NULL,
    weekly_schedules JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. 1번 테스트 환자 마스터 데이터 (박현진 님 시뮬레이션 샘플) 자동 삽입
INSERT INTO patients (
    blood_type, height, weight, diagnosis, allergies, insurance_type, care_grade, hospital_info,
    cognitive_status, consciousness_level, mobility_type, meal_type,
    adl_evaluation, iadl_evaluation, medications, special_treatments, medical_history,
    wake_time, sleep_time, meal_restriction, communication, problem_behaviors
) VALUES (
    'A+', 162, 54, '알츠하이머형 치매, 만성 고혈압, 퇴행성 관절염', '없음 (NKA)', '건강보험 일반', '장기요양 3등급', '서울중앙병원 시니어케어학과 김주치의',
    '경도 치매', '명료', '보행기/워커', '일반식',
    '{"식사": "독립", "목욕_세면": "부분 보조", "착탈의": "부분 보조", "화장실": "부분 보조", "이동": "부분 보조", "체위변경": "독립"}',
    '{"전화사용": "독립", "장보기": "완전 보조", "식사준비": "완전 보조", "집안일": "완전 보조", "세탁": "완전 보조", "교통수단이용": "완전 보조", "약관리": "완전 보조", "재정관리": "완전 보조"}',
    '[{"name": "아리셉트정 (치매 증상 완화제)", "dosage": "5mg 1정", "time": "아침", "food_relation": "식후", "notice": "복용 후 가벼운 메스꺼움 관찰 요망"}, {"name": "딜라트렌정 (고혈압 치료제)", "dosage": "12.5mg 1정", "time": "아침", "food_relation": "식후", "notice": "기립성 저혈압 위험 유발 가능, 급격한 기상 금지"}]',
    ARRAY['상처 , 드레싱'],
    '{"최근입원": "1년 내 없음", "최근수술": "없음", "정기진료주기": "3개월", "다음예정일": "2026-08-15"}',
    '07:00', '21:30', ARRAY['저염'], '느림', ARRAY['야간 각성 , 수면장애', '반복 질문']
);

-- 6. 1번 환자 연동 실시간 돌봄 서술 일지 적재
INSERT INTO care_logs (patient_id, log_content) VALUES 
(1, '새벽 2시경 잠에서 깨어나 거실을 서성거리시며 집으로 가야 한다고 반복 질문을 하심. 따뜻한 보리차를 대접하며 정서적으로 안정시킨 후 다시 취침 유도함.'),
(1, '낮 산책 시 워커 바퀴에 걸려 중심을 잃으실 뻔함. 다행히 바로 측면 보조하여 낙상은 면했으나 이동 시 손 닿는 거리 밀착 마킹 유지함.');
