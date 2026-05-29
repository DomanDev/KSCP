# Backend PR / Demo Readiness Summary

이 문서는 backend MVP를 PR 리뷰와 팀 데모에 공유하기 위한 요약 문서입니다.
endpoint path, file name, environment variable, command, code identifier는 English 그대로 표기합니다.

## 1. Backend MVP Summary

현재 backend는 healthcare survey 기반 AI report MVP의 핵심 흐름을 지원합니다.

지원되는 전체 흐름은 다음과 같습니다.

```text
register/login
-> active survey 조회
-> survey response 제출
-> admin AIReport 생성
-> admin AI generation trigger
-> admin ReportRevision 생성/수정/승인
-> user approved final result 조회
-> audit logging
-> notification 생성/send/list/detail/retry
```

중요한 설계 기준:

- `AIReport.original_result`는 original AI draft로 보존합니다.
- admin이 검토/수정한 내용은 `ReportRevision.revised_result`에 저장합니다.
- USER는 `APPROVED` 상태의 `ReportRevision`만 final result로 볼 수 있습니다.
- audit log는 action/reference 중심으로 저장하고 민감한 content는 저장하지 않습니다.
- notification은 결과 본문 전달이 아니라 “결과가 준비됨”을 알리는 availability notice입니다.
- default provider는 `AI_PROVIDER=placeholder`, `EMAIL_PROVIDER=placeholder`입니다.

## 2. Implemented Feature Checklist

- [x] Auth
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `GET /api/auth/me`
- [x] Survey
  - `GET /api/surveys/active`
  - `GET /api/surveys/{survey_id}`
- [x] Survey responses
  - `POST /api/survey-responses`
  - `GET /api/survey-responses/me`
  - `GET /api/survey-responses/{response_id}`
- [x] AIReport
  - `ai_reports` model/table
  - provider abstraction
  - sanitized provider-neutral input/request builder
  - structured output contract
- [x] Admin generation trigger
  - `POST /api/admin/ai-reports/from-response/{response_id}`
  - `GET /api/admin/ai-reports`
  - `GET /api/admin/ai-reports/{report_id}`
  - `POST /api/admin/ai-reports/{report_id}/generate`
- [x] ReportRevision
  - `report_revisions` model/table
  - create/list/detail/update endpoints
- [x] Approval gate
  - `POST /api/admin/report-revisions/{revision_id}/approve`
  - one approved revision per AIReport
- [x] User final result
  - `GET /api/results/me`
  - `GET /api/results/{result_id}`
- [x] AuditLog
  - `audit_logs` model/table
  - `AuditService`
  - admin-only audit log list/detail APIs
  - MVP audit events connected
- [x] Notification
  - `notifications` model/table
  - approval 후 `FINAL_RESULT_READY` notification 생성
  - admin notification send/list/detail/retry
- [x] EmailProvider placeholder
  - `PlaceholderEmailProvider`
  - `DisabledEmailProvider`
  - email provider factory
  - real email sending 없음
- [x] Docs
  - `docs/backend-api-flow.md`
  - `docs/backend-demo-runbook.md`
  - `docs/security-policy.md`
  - `docs/env-setup.md`
  - `docs/backend-pr-summary.md`
- [x] Tests
  - unit/integration tests
  - MVP happy-path integration test
  - normal tests에서 external OpenAI/email call 없음

## 3. Security Highlights

리뷰어가 특히 봐야 할 보안 포인트입니다.

- USER는 `AIReport.original_result`를 받지 않습니다.
- USER는 `APPROVED` 상태의 `ReportRevision`만 final result로 받습니다.
- USER는 다른 사용자의 survey response나 final result에 접근할 수 없습니다.
- ownership mismatch는 적절한 곳에서 `404`로 처리해 resource enumeration을 줄입니다.
- admin endpoints는 `ADMIN` 권한을 요구합니다.
- server-side `current_user.id`를 사용하고 request body의 `user_id`를 신뢰하지 않습니다.
- audit metadata는 allowlist 기반으로 sanitize됩니다.
- audit metadata에는 full survey answers, prompt, `original_result`, `revised_result`, final result content, token, API key를 저장하지 않습니다.
- notification response는 `recipient`를 노출하지 않습니다.
- email body는 report content, health detail, risk level, recommendations, diagnosis, survey answers를 포함하지 않습니다.
- real OpenAI/email call은 normal tests와 default local development에서 실행되지 않습니다.

## 4. Local Verification Commands

아래 명령은 Windows PowerShell 기준입니다.

### Alembic current

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic current
```

Expected:

```text
11a8b446b0dc (head)
```

### Compile check

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m compileall app tests
```

### Full test suite

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests
```

Expected:

```text
158 passed, 1 skipped
```

### MVP happy-path integration test

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests\test_mvp_happy_path.py
```

### Run local server

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
$env:ENVIRONMENT="dev"
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Health check:

```powershell
Invoke-RestMethod -Method GET -Uri http://127.0.0.1:8000/
```

## 5. Documentation Map

- `docs/backend-api-flow.md`
  - backend endpoint 흐름, role, request/response note, security note를 정리한 문서입니다.
- `docs/backend-demo-runbook.md`
  - Windows local demo 실행 절차와 demo limitation을 정리한 runbook입니다.
- `docs/security-policy.md`
  - backend 보안 경계, ownership, approval gate, audit, notification/email 안전 정책을 정리한 문서입니다.
- `docs/env-setup.md`
  - `.env` 변수, placeholder mode, database setup, PowerShell command를 정리한 문서입니다.
- `docs/backend-pr-summary.md`
  - PR/demo 공유용 요약 문서입니다.

## 6. Deferred Items / Not Implemented Yet

현재 의도적으로 deferred된 항목입니다.

- Real OpenAI integration test
  - API cost 때문에 deferred입니다.
  - opt-in으로만 실행해야 합니다.
- Real SMTP/Gmail/SendGrid provider
  - 아직 구현되어 있지 않습니다.
  - 현재 `EMAIL_PROVIDER=placeholder`가 safe default입니다.
- Notification audit events
  - `NOTIFICATION_SENT`, `NOTIFICATION_FAILED`, `NOTIFICATION_RETRIED` 같은 별도 audit action은 아직 deferred입니다.
- Production deployment/secret management
  - managed secret store, secret rotation, production deployment hardening은 out of scope입니다.
- Frontend integration
  - 별도 작업입니다.
- Real patient/health data
  - local demo나 tests에 사용하면 안 됩니다.

## 7. PR Notes For Reviewers

리뷰 시 참고할 점입니다.

- normal tests는 real OpenAI API를 호출하지 않습니다.
- normal tests는 real email을 보내지 않습니다.
- `AI_PROVIDER=placeholder`, `EMAIL_PROVIDER=placeholder`는 의도된 safe default입니다.
- current DB migration head는 `11a8b446b0dc (head)`입니다.
- expected tests result는 `158 passed, 1 skipped`입니다.
- legacy `care_plans`, `verification_codes` 관련 model/route는 Step 8-B에서 제거되었습니다.
- backend metadata에는 clean MVP tables만 포함되어야 합니다.

리뷰어가 집중해서 볼 영역:

- permission/ownership
- approval gate
- sensitive data exposure
- audit metadata sanitization
- notification recipient/result content exposure
- docs consistency

## 8. Suggested PR Description Draft

아래 내용을 PR description에 복사해서 사용할 수 있습니다.

```markdown
## Summary

Backend MVP core flow를 정리하고 안정화했습니다.
현재 backend는 auth, survey submission, AIReport generation boundary, admin report revision/approval, user approved final result access, audit logging, notification placeholder flow를 지원합니다.

## Major Changes

- Email/password auth 및 role-based authorization
- Fixed survey read APIs 및 survey response submission/ownership checks
- AIReport model/service/provider boundary 및 admin generation trigger
- ReportRevision create/list/detail/update/approve flow
- USER approved final result APIs
- AuditLog model/service/admin read APIs 및 MVP audit events
- Notification model/service/admin send/list/detail/retry APIs
- Placeholder AI/email providers 유지
- Legacy backend leftovers 제거
- MVP happy-path integration test 추가
- Backend docs 추가:
  - `docs/backend-api-flow.md`
  - `docs/backend-demo-runbook.md`
  - `docs/security-policy.md`
  - `docs/env-setup.md`
  - `docs/backend-pr-summary.md`

## Security Considerations

- USER는 `AIReport.original_result`를 받지 않습니다.
- USER는 `APPROVED` ReportRevision만 final result로 조회합니다.
- USER는 다른 사용자의 survey response/final result를 조회할 수 없습니다.
- Admin endpoint는 server-side `ADMIN` 권한을 요구합니다.
- Audit metadata는 allowlist 기반으로 sanitize됩니다.
- Notification response는 `recipient`를 노출하지 않습니다.
- Email body에는 report/health detail이 포함되지 않습니다.
- Normal tests와 default local setup에서는 real OpenAI/email call이 발생하지 않습니다.

## Tests

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests
```

Expected:

```text
158 passed, 1 skipped
```

Additional checks:

```powershell
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic current
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m compileall app tests
```

## Deferred Items

- Real OpenAI integration test는 API cost 때문에 opt-in/deferred입니다.
- Real SMTP/Gmail/SendGrid provider는 아직 구현하지 않았습니다.
- Notification audit events는 deferred입니다.
- Production deployment/secret management는 out of scope입니다.
- Frontend integration은 별도 작업입니다.
- Local demo/tests에는 real patient/health data를 사용하지 않습니다.
```
