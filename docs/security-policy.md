# Backend Security Policy

이 문서는 backend MVP를 개발하거나 데모할 때 반드시 지켜야 하는 보안 기준을 정리합니다.
endpoint path, HTTP method, field name, file name, environment variable name은 코드와 맞추기 위해 English 그대로 표기합니다.

## 1. Security Overview

이 backend는 단순 설문 앱이 아니라 healthcare-related data를 다루는 MVP입니다.

현재 backend가 다루는 주요 데이터는 다음과 같습니다.

- healthcare-related survey responses
- AI-generated report drafts
- admin-reviewed report revisions
- approved final results
- audit logs
- notifications

기본 원칙은 간단합니다.

- survey answers와 result content는 민감정보로 취급합니다.
- 필요한 endpoint에서만 필요한 데이터만 반환합니다.
- normal USER에게 raw AI output이나 unapproved revision을 노출하지 않습니다.
- admin 동작은 server-side authorization과 audit log를 통해 추적합니다.
- provider, prompt, email, audit 관련 데이터는 민감정보가 섞이지 않도록 최소화합니다.

## 2. Role Separation

### unauthenticated

로그인하지 않은 요청입니다.

- 허용되는 대표 endpoint:
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `GET /`
- protected endpoint는 token 없이 호출하면 `401`을 반환해야 합니다.

### USER

일반 사용자입니다.

- 자신의 survey responses만 조회할 수 있습니다.
- 자신의 approved final results만 조회할 수 있습니다.
- admin endpoint를 호출할 수 없습니다.
- normal USER가 admin endpoint를 호출하면 `403`이어야 합니다.

### ADMIN

관리자입니다.

- AIReport 생성/조회/generation trigger 가능
- ReportRevision 생성/수정/승인 가능
- audit log 및 notification 관리 endpoint 접근 가능
- admin 권한은 frontend가 아니라 backend dependency에서 server-side로 검사해야 합니다.

중요:

- admin endpoint는 반드시 `require_admin` 같은 server-side 권한 검사를 사용해야 합니다.
- frontend route guard만으로 admin 권한을 보호하면 안 됩니다.

## 3. Ownership Rules

사용자 소유 데이터는 항상 server-side `current_user.id` 기준으로 필터링해야 합니다.

현재 중요한 ownership rule은 다음과 같습니다.

- USER는 자신의 `survey_responses`만 조회할 수 있습니다.
- USER는 자신의 `APPROVED` final results만 조회할 수 있습니다.
- USER는 다른 사용자의 result나 response를 조회할 수 없습니다.
- ownership이 맞지 않는 경우에는 가능한 곳에서 `404`를 반환해 resource 존재 여부를 노출하지 않습니다.
- request body의 `user_id`를 신뢰하면 안 됩니다.
- `user_id`, `target_user_id`, `approved_by`, `reviewed_by` 같은 server-side identity field는 backend가 결정해야 합니다.

예시:

- `GET /api/survey-responses/{response_id}`는 current user 소유 response만 반환합니다.
- `GET /api/results/{result_id}`는 `APPROVED`이고 current user 소유인 result만 반환합니다.
- `GET /api/results/me`도 admin lookup endpoint가 아니며 `current_user.id` 기준으로만 조회합니다.

## 4. Approval Gate

사용자가 보는 final result는 반드시 admin approval gate를 통과해야 합니다.

데이터 분리 원칙:

- `AIReport.original_result`
  - AI provider가 생성한 original draft입니다.
  - admin/internal 용도입니다.
  - USER에게 직접 반환하면 안 됩니다.
- `ReportRevision.revised_result`
  - admin이 검토하고 수정한 결과입니다.
  - approval 전에는 USER에게 반환하면 안 됩니다.
- `APPROVED` ReportRevision
  - USER가 `GET /api/results/me`, `GET /api/results/{result_id}`로 볼 수 있는 final result의 source입니다.

approval 관련 규칙:

- approval은 `POST /api/admin/report-revisions/{revision_id}/approve`에서만 수행합니다.
- `PATCH /api/admin/report-revisions/{revision_id}`는 `APPROVED`를 설정하지 않습니다.
- unapproved revisions는 USER endpoint에서 반환하지 않습니다.
- `AIReport.original_result`는 admin review 중에도 덮어쓰지 않습니다.

## 5. AI Provider Boundary

AI provider는 교체 가능해야 하고, route handler가 직접 provider API를 호출하면 안 됩니다.

현재 기준:

- 기본값은 `AI_PROVIDER=placeholder`입니다.
- placeholder provider는 real OpenAI/GPT API를 호출하지 않습니다.
- normal tests는 OpenAI API를 호출하지 않습니다.
- real OpenAI integration은 opt-in이며 비용이 발생할 수 있습니다.
- real OpenAI test나 demo는 팀 승인, API key 준비, 비용 수락 후에만 진행합니다.

금지 사항:

- full survey answers를 log에 남기지 않습니다.
- full prompt 또는 provider-specific request body를 log에 남기지 않습니다.
- raw provider response를 DB나 audit log에 저장하지 않습니다.
- provider stack trace를 client response나 DB에 저장하지 않습니다.
- provider error는 safe summary로만 저장합니다.

현재 provider failure 예시는 다음처럼 안전한 메시지로 저장되어야 합니다.

```text
AI generation provider failed.
AI generation provider timed out.
AI generation provider returned invalid output.
```

## 6. Audit Logging Rules

Audit log는 민감한 내용을 저장하는 곳이 아니라, 누가 어떤 action을 어떤 target에 수행했는지 추적하는 곳입니다.

저장 가능한 성격:

- actor reference
- actor role
- action
- target type
- target id
- target user id
- request id, ip address, user agent
- sanitized metadata

`metadata`는 allowlist 기반으로 sanitize됩니다.
현재 안전하게 허용되는 대표 key는 다음과 같습니다.

- `endpoint`
- `success`
- `status_before`
- `status_after`
- `safe_failure_category`
- `ai_report_id`
- `survey_response_id`
- `report_revision_id`
- `result_id`
- `count`

Audit log에 저장하면 안 되는 값:

- survey answers
- AI prompts
- `AIReport.original_result`
- `ReportRevision.revised_result`
- final result content
- tokens
- API keys
- passwords
- raw provider responses
- stack traces
- sensitive request bodies

Audit log read APIs:

- `GET /api/admin/audit-logs`
- `GET /api/admin/audit-logs/{audit_log_id}`

이 endpoint들은 admin-only입니다.
normal USER는 audit log를 조회할 수 없습니다.

## 7. Notification / Email Safety

Notification과 email은 result delivery가 아니라 availability notice입니다.

즉, email은 “결과가 준비되었으니 로그인해서 확인하라”는 안내만 해야 합니다.
email body에 report 내용을 넣으면 안 됩니다.

현재 safe email content는 다음 의미만 담습니다.

```text
Your care report is ready. Please log in to your account to view it.
```

금지 사항:

- report content 포함 금지
- risk level 포함 금지
- recommendations 포함 금지
- diagnosis 포함 금지
- survey answers 포함 금지
- `AIReport.original_result` 포함 금지
- `ReportRevision.revised_result` 포함 금지

Recipient 처리:

- `recipient`는 PII입니다.
- notification DB row에는 저장될 수 있지만 API response에는 반환하지 않습니다.
- audit metadata에도 `recipient`를 저장하지 않습니다.
- log에도 `recipient`를 남기지 않습니다.

현재 email provider 상태:

- 기본값은 `EMAIL_PROVIDER=placeholder`입니다.
- placeholder provider는 real email을 보내지 않습니다.
- real SMTP/Gmail/SendGrid sending은 아직 구현되어 있지 않습니다.

## 8. Sensitive Data That Must Not Be Logged Or Returned

다음 데이터는 log, audit metadata, client response, PR/issue/chat에 노출하지 않습니다.

- `password`
- `password_hash`
- access token
- API key
- SMTP password
- full survey answers
- prompt/full prompt
- `AIReport.original_result` to users
- `ReportRevision.revised_result` to unauthorized users
- final result content in notifications/email
- provider raw responses
- stack traces
- request bodies for sensitive endpoints
- recipient raw email address in notification API responses or audit metadata

추가로 주의할 값:

- `.env` 전체 내용
- `DATABASE_URL` production value
- real user email/phone/address
- provider message body
- provider credentials

## 9. Current Deferred Items

현재 MVP에서 의도적으로 deferred된 항목입니다.

- real OpenAI integration test
  - 비용 문제로 기본 실행하지 않습니다.
  - opt-in으로만 실행해야 합니다.
- real email provider
  - SMTP/Gmail/SendGrid provider는 아직 구현되어 있지 않습니다.
  - 현재는 placeholder provider만 safe default입니다.
- notification audit events
  - `NOTIFICATION_SENT`, `NOTIFICATION_FAILED` 같은 별도 audit action은 아직 구현하지 않았습니다.
- production-grade deployment/secret management
  - production secret rotation, managed secret store, full compliance process는 아직 out of scope입니다.

## 10. Practical Developer Rules

개발자가 실수하지 않기 위한 실무 규칙입니다.

- `backend/.env`를 commit하지 않습니다.
- real API key를 commit하지 않습니다.
- real SMTP password나 app password를 commit하지 않습니다.
- local demo에 real patient data를 사용하지 않습니다.
- issue, PR, chat log에 secret을 붙여넣지 않습니다.
- screenshot 공유 시 token, email, DB URL, secret을 가립니다.
- normal development에서는 `AI_PROVIDER=placeholder`를 유지합니다.
- normal development에서는 `EMAIL_PROVIDER=placeholder`를 유지합니다.
- PR 전에는 backend tests를 실행합니다.

권장 test command:

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests
```

현재 기대 결과:

```text
158 passed, 1 skipped
```
