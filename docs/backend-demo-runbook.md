# Backend Demo Runbook

이 문서는 Windows 로컬 개발 환경에서 backend MVP를 실행하고 데모하는 절차를 정리합니다.
명령어, 파일명, 환경변수명, endpoint path는 English 그대로 유지합니다.

## 1. 전제 조건

로컬에 다음이 준비되어 있어야 합니다.

- Python 3.13 계열
- PostgreSQL
- PowerShell
- 프로젝트 루트: `C:\Users\Administrator\Desktop\CoProject`

주의:

- local demo에는 실제 건강정보나 실제 환자정보를 사용하지 마십시오.
- `.env`에는 real API key, real SMTP password, production secret을 넣지 마십시오.
- 기본 설정은 OpenAI와 email 모두 placeholder provider를 사용합니다.

## 2. Backend 의존성 설치

프로젝트 루트에서 실행합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

새 가상환경을 만들어야 한다면 예시는 다음과 같습니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

## 3. `.env` 준비

`backend\.env.example`을 `backend\.env`로 복사합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject
Copy-Item backend\.env.example backend\.env
```

로컬 PostgreSQL 설정에 맞게 최소한 다음 값을 확인합니다.

```text
DATABASE_URL=postgresql+psycopg2://postgres:postgres@localhost:5432/co_project_dev
SECRET_KEY=dev-only-change-me-jwt-secret
AI_PROVIDER=placeholder
EMAIL_PROVIDER=placeholder
```

주의:

- `OPENAI_API_KEY`에는 real key를 넣지 않아도 됩니다.
- Step 8-C-1 기준 real OpenAI integration은 비용 문제로 deferred/opt-in입니다.
- `SMTP_PASSWORD` 같은 email credential은 아직 사용하지 않습니다.
- real SMTP/Gmail/SendGrid sending은 구현되어 있지 않습니다.

## 4. Database migration 실행

먼저 PostgreSQL에서 `co_project_dev` database가 존재해야 합니다.

backend directory에서 Alembic migration을 적용합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic upgrade head
```

정상 head는 다음이어야 합니다.

```text
11a8b446b0dc (head)
```

확인은 다음 명령으로 합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic current
```

## 5. Fixed survey seed

고정 MVP survey를 seed합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe scripts\seed_fixed_survey.py
```

예상 출력 예시는 다음과 같습니다.

```text
Fixed survey created.
Questions created: 6
Questions updated: 0
```

이미 존재하는 경우 metadata와 questions가 update될 수 있습니다.

## 6. Admin user 생성

demo용 admin 계정을 생성합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
$env:ADMIN_EMAIL="admin-demo@example.com"
$env:ADMIN_PASSWORD="change-me-admin-password"
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe scripts\create_admin.py
```

이미 USER로 생성된 계정을 ADMIN으로 승격해야 하는 경우에만 명시적으로 사용합니다.

```powershell
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe scripts\create_admin.py --promote-existing
```

주의:

- demo password도 repository에 commit하지 마십시오.
- production secret이나 실제 계정 정보를 사용하지 마십시오.

## 7. Backend server 실행

개발 모드로 실행합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
$env:ENVIRONMENT="dev"
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

확인:

```powershell
Invoke-RestMethod -Method GET -Uri http://127.0.0.1:8000/
```

예상 응답:

```json
{"status":"ok"}
```

`ENVIRONMENT=dev`이면 local docs도 사용할 수 있습니다.

```text
http://127.0.0.1:8000/docs
```

## 8. Tests 실행

전체 test suite:

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests
```

현재 기준 기대 결과:

```text
158 passed, 1 skipped
```

MVP happy-path만 빠르게 확인:

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests\test_mvp_happy_path.py
```

이 테스트는 fake AI provider와 placeholder email provider를 사용하므로 real OpenAI call이나 real email sending이 발생하지 않습니다.

## 9. Recommended Demo Flow

### Demo mode limitation

현재 local 기본 설정(AI_PROVIDER=placeholder)에서는 순수 수동 API 호출만으로 AIReport를 GENERATED 상태로 만들 수 없습니다.

따라서 데모 방식은 둘 중 하나를 선택합니다.

A. 비용 없는 안정 데모:
   tests/test_mvp_happy_path.py를 실행해 fake provider 기반 전체 흐름을 보여줍니다.

B. 수동 API 부분 데모:
   1~6단계까지 수동 API로 보여주고,
   revision/approval/final result/notification 전체 흐름은 E2E 테스트로 검증합니다.

C. 실제 OpenAI 데모:
   팀 승인, API key, 비용 확인 후 opt-in으로만 진행합니다.

아래는 backend MVP를 설명할 때 권장하는 흐름입니다.

### 1. normal user register/login

```powershell
$base="http://127.0.0.1:8000"

Invoke-RestMethod -Method POST -Uri "$base/api/auth/register" `
  -ContentType "application/json" `
  -Body '{"email":"user-demo@example.com","password":"change-me-user-password"}'

$login = Invoke-RestMethod -Method POST -Uri "$base/api/auth/login" `
  -ContentType "application/json" `
  -Body '{"email":"user-demo@example.com","password":"change-me-user-password"}'

$userToken = $login.access_token
$userHeaders = @{ Authorization = "Bearer $userToken" }
```

### 2. get active survey

```powershell
$survey = Invoke-RestMethod -Method GET -Uri "$base/api/surveys/active" -Headers $userHeaders
$survey.id
```

### 3. submit survey response

sample answer는 seed survey 기준입니다.

```powershell
$answers = @{
  survey_id = $survey.id
  answers = @{
    age_range = "65_74"
    care_needed_reason = @("mobility_support", "daily_living_support")
    mobility_level = "needs_some_help"
    medication_support_needed = $true
    preferred_contact_method = "email"
    additional_notes = "Demo note only. Do not use real health data."
  }
} | ConvertTo-Json -Depth 5

$surveyResponse = Invoke-RestMethod -Method POST -Uri "$base/api/survey-responses" `
  -Headers $userHeaders `
  -ContentType "application/json" `
  -Body $answers

$surveyResponse.id
```

주의:

- local demo에도 실제 건강정보를 넣지 마십시오.
- `SURVEY_RESPONSE_SUBMITTED` audit event가 생성됩니다.

### 4. admin login/token

```powershell
$adminLogin = Invoke-RestMethod -Method POST -Uri "$base/api/auth/login" `
  -ContentType "application/json" `
  -Body '{"email":"admin-demo@example.com","password":"change-me-admin-password"}'

$adminToken = $adminLogin.access_token
$adminHeaders = @{ Authorization = "Bearer $adminToken" }
```

### 5. create AI report

```powershell
$aiReport = Invoke-RestMethod -Method POST `
  -Uri "$base/api/admin/ai-reports/from-response/$($surveyResponse.id)" `
  -Headers $adminHeaders

$aiReport.id
```

### 6. trigger AI generation with placeholder/fake provider

기본 local 설정은 `AI_PROVIDER=placeholder`입니다.
이 설정은 real OpenAI call을 하지 않으며, generation trigger가 안전하게 `FAILED`로 끝나는 것이 정상입니다.

```powershell
$generated = Invoke-RestMethod -Method POST `
  -Uri "$base/api/admin/ai-reports/$($aiReport.id)/generate" `
  -Headers $adminHeaders

$generated.generation_status
$generated.error_message
```

중요:

- pure manual API demo에서 placeholder provider는 실제 `GENERATED` result를 만들지 않습니다.
- no-cost full happy path는 `tests/test_mvp_happy_path.py`에서 fake provider로 검증합니다.
- real OpenAI integration은 opt-in이며 비용 문제로 deferred 상태입니다.
- real OpenAI key를 넣고 호출하는 demo는 팀 승인 후 별도 절차로 진행해야 합니다.

### 7. create revision

`POST /api/admin/ai-reports/{report_id}/revisions`는 `GENERATED` AIReport에 대해서만 정상 동작합니다.

따라서 no-cost full flow를 보여주려면 다음 중 하나를 선택합니다.

1. `tests/test_mvp_happy_path.py`를 실행해 fake provider 기반 전체 흐름을 보여줍니다.
2. real OpenAI integration을 팀 승인 후 opt-in으로 사용합니다.
3. 개발자가 DB/test fixture를 사용해 `GENERATED` 상태의 AIReport를 준비합니다.

API 형태는 다음과 같습니다.

```powershell
$revisionBody = @{
  revised_result = @{
    summary = "Approved demo summary."
    risk_level = "low"
    recommendations = @("Demo recommendation only.")
  }
  revision_note = "Internal demo note."
} | ConvertTo-Json -Depth 5

$revision = Invoke-RestMethod -Method POST `
  -Uri "$base/api/admin/ai-reports/$($aiReport.id)/revisions" `
  -Headers $adminHeaders `
  -ContentType "application/json" `
  -Body $revisionBody
```

### 8. update revision to REVISED

```powershell
$updateBody = @{ review_status = "REVISED" } | ConvertTo-Json

$revision = Invoke-RestMethod -Method PATCH `
  -Uri "$base/api/admin/report-revisions/$($revision.id)" `
  -Headers $adminHeaders `
  -ContentType "application/json" `
  -Body $updateBody
```

### 9. approve revision

```powershell
$approved = Invoke-RestMethod -Method POST `
  -Uri "$base/api/admin/report-revisions/$($revision.id)/approve" `
  -Headers $adminHeaders
```

approval 성공 후:

- `review_status = APPROVED`
- user final result access 가능
- `FINAL_RESULT_READY` notification이 `PENDING`으로 생성
- `ADMIN_APPROVED_REPORT_REVISION` audit event 생성

위 내용을 좀 더 풀어서 설명하자면,
현재 local 기본 설정(AI_PROVIDER=placeholder)에서는 순수 수동 API 호출만으로 AIReport를 GENERATED 상태로 만들 수 없습니다.

따라서 데모 방식은 셋 중 하나를 선택합니다.

A. 비용 없는 안정 데모:
   tests/test_mvp_happy_path.py를 실행해 fake provider 기반 전체 흐름을 보여줍니다.

B. 수동 API 부분 데모:
   1~6단계까지 수동 API로 보여주고,
   revision/approval/final result/notification 전체 흐름은 E2E 테스트로 검증합니다.

C. 실제 OpenAI 데모:
   팀 승인, API key, 비용 확인 후 opt-in으로만 진행합니다.

### 10. user views approved result

```powershell
$results = Invoke-RestMethod -Method GET -Uri "$base/api/results/me" -Headers $userHeaders
$result = Invoke-RestMethod -Method GET -Uri "$base/api/results/$($revision.id)" -Headers $userHeaders
```

보안 확인:

- response에는 `AIReport.original_result`가 없습니다.
- response에는 unapproved revision이 없습니다.
- 다른 사용자의 result는 조회할 수 없습니다.

### 11. notification created

```powershell
$notifications = Invoke-RestMethod -Method GET `
  -Uri "$base/api/admin/notifications?report_revision_id=$($revision.id)" `
  -Headers $adminHeaders

$notifications
```

보안 확인:

- response에는 `recipient`가 없습니다.
- final result content가 notification response에 포함되지 않습니다.

### 12. admin sends notification using placeholder

```powershell
$notificationId = $notifications[0].id

$sent = Invoke-RestMethod -Method POST `
  -Uri "$base/api/admin/notifications/$notificationId/send" `
  -Headers $adminHeaders

$sent.status
$sent.provider
```

기본 placeholder provider에서는 실제 email을 보내지 않고 다음처럼 처리됩니다.

```text
status = SENT
provider = placeholder
provider_message_id = placeholder-message-id
```

### 13. audit logs visible

```powershell
Invoke-RestMethod -Method GET `
  -Uri "$base/api/admin/audit-logs?limit=20" `
  -Headers $adminHeaders
```

확인할 주요 event:

- `USER_REGISTERED`
- `USER_LOGGED_IN`
- `SURVEY_RESPONSE_SUBMITTED`
- `ADMIN_CREATED_AI_REPORT`
- `ADMIN_TRIGGERED_AI_GENERATION`
- `ADMIN_CREATED_REPORT_REVISION`
- `ADMIN_UPDATED_REPORT_REVISION`
- `ADMIN_APPROVED_REPORT_REVISION`
- `USER_VIEWED_FINAL_RESULT`
- `ADMIN_VIEWED_AUDIT_LOG`

audit metadata에는 full survey answers, prompt, `original_result`, `revised_result`, final result content가 저장되지 않아야 합니다.

## 10. No-cost full flow demo 권장 방식

현재 local 기본 설정만으로는 real AI generation을 하지 않습니다.
따라서 비용 없는 전체 happy path는 자동화된 integration test로 보여주는 것이 가장 안전합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests\test_mvp_happy_path.py -q
```

이 테스트가 검증하는 내용:

- survey response 제출
- admin AIReport 생성
- fake provider 기반 generation success
- revision 생성/수정/승인
- user approved result 조회
- notification 생성 및 placeholder send
- 주요 audit logs 생성
- sensitive data 비노출

## 11. Real OpenAI / Real Email 상태

### OpenAI

- `OpenAIProvider` 구현은 존재하지만 기본 provider는 아닙니다.
- real OpenAI integration test는 opt-in이고 기본 test suite에서는 skip됩니다.
- 비용 문제로 현재 demo에서는 실행하지 않는 것을 권장합니다.
- `OPENAI_API_KEY`를 commit하지 마십시오.

### Email

- real SMTP/Gmail/SendGrid provider는 아직 구현되어 있지 않습니다.
- `EMAIL_PROVIDER=placeholder`가 기본값입니다.
- placeholder provider는 실제 email을 보내지 않습니다.
- email body는 report/health detail 없이 안전한 안내 문구만 사용합니다.

## 12. Demo 시 주의사항

- 실제 환자 정보, 실제 건강정보, 실제 연락처를 입력하지 마십시오.
- screenshot이나 로그 공유 시 token, email, DB connection string, secret을 가리십시오.
- admin endpoint는 반드시 admin token으로만 호출하십시오.
- user에게 노출되는 결과는 approved revision에서만 나와야 합니다.
- `AIReport.original_result`는 admin/internal 용도이며 user API에서 보여주면 안 됩니다.
