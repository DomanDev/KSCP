# Backend Handoff Checklist

이 문서는 backend를 frontend 팀에 넘기거나, Git commit을 만들거나, feature branch를 push하거나, `develop`으로 Pull Request를 열기 전에 확인할 체크리스트입니다.

현재 backend MVP는 기능 구현, cleanup, test hardening, 문서화가 완료된 상태를 기준으로 합니다. 이 문서는 실행 명령과 검토 항목을 한 곳에 모아 handoff와 PR 준비를 안전하게 만들기 위한 실무용 문서입니다.

## 1. Handoff Summary

현재 backend MVP는 healthcare survey 기반 AI report workflow의 핵심 흐름을 지원합니다.

구현된 영역:

- [x] Auth
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `GET /api/auth/me`
- [x] Survey
  - fixed survey 조회
  - active survey 조회
- [x] Survey responses
  - authenticated user submission
  - current user ownership 기반 조회
- [x] AIReport / provider boundary
  - admin-only AIReport 생성
  - admin-only generation trigger
  - provider abstraction
  - `AI_PROVIDER=placeholder` safe default
  - OpenAI provider 구현은 있으나 normal tests/default local flow에서 real OpenAI call 없음
- [x] Admin review / approval
  - ReportRevision 생성
  - update
  - approval gate
  - `AIReport.original_result`와 `ReportRevision.revised_result` 분리
- [x] User approved final result
  - user는 `APPROVED` ReportRevision 기반 final result만 조회
  - 다른 user result 접근 차단
- [x] Audit logs
  - MVP 핵심 이벤트 기록
  - admin-only audit log read APIs
  - allowlist 기반 metadata sanitizer
- [x] Notifications
  - approval 후 `PENDING` notification 생성
  - admin notification send/list/detail/retry
  - `EMAIL_PROVIDER=placeholder` safe default
  - real SMTP/Gmail/SendGrid sending 없음
- [x] Documentation
  - backend API flow
  - demo runbook
  - security policy
  - env setup
  - PR summary
  - frontend integration contract
- [x] Tests
  - security/ownership/status transition 중심 테스트
  - MVP happy-path integration test
  - normal tests에서 real OpenAI/email call 없음

## 2. Required Local Verification Checklist

아래 명령은 Windows PowerShell 기준입니다.

### Current directory 확인

- [ ] repository root에서 작업 중인지 확인합니다.

```powershell
Get-Location
```

기대 위치 예시:

```text
C:\Users\Administrator\Desktop\CoProject
```

### Backend directory로 이동

- [ ] backend 명령은 `backend/`에서 실행합니다.

```powershell
Set-Location backend
```

### Alembic current 확인

- [ ] local DB migration head를 확인합니다.

```powershell
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic current
```

기대값:

```text
11a8b446b0dc (head)
```

### Compile check

- [ ] Python syntax/import level check를 실행합니다.

```powershell
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m compileall app tests
```

### Full tests

- [ ] 전체 backend test suite를 실행합니다.

```powershell
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests
```

현재 기대 결과:

```text
158 passed, 1 skipped
```

나중에 테스트가 추가되면 숫자는 증가할 수 있습니다. 중요한 기준은 full tests가 실패 없이 통과하고, real OpenAI integration test가 default로 skip되는 것입니다.

### MVP happy-path test

- [ ] 핵심 MVP happy path만 별도로 확인합니다.

```powershell
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests\test_mvp_happy_path.py
```

이 테스트는 fake AI provider와 placeholder email provider를 사용해야 하며 real OpenAI call이나 real email sending이 발생하면 안 됩니다.

### Optional server run

- [ ] local API server를 실행해 frontend 연결 준비 상태를 확인합니다.

```powershell
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

기본 확인:

```powershell
Invoke-RestMethod -Method Get -Uri "http://127.0.0.1:8000/"
```

기대 응답:

```json
{
  "status": "ok"
}
```

### Docs 존재 확인

- [ ] handoff에 필요한 docs가 모두 있는지 확인합니다.

```powershell
Get-ChildItem ..\docs
```

필수 docs:

- `docs/backend-api-flow.md`
- `docs/backend-demo-runbook.md`
- `docs/security-policy.md`
- `docs/env-setup.md`
- `docs/backend-pr-summary.md`
- `docs/frontend-integration-contract.md`
- `docs/backend-handoff-checklist.md`

## 3. Git Safety Checklist

PR 전에는 Git에 무엇이 올라가는지 반드시 확인합니다. 아래 명령은 repository root에서 실행합니다.

```powershell
Set-Location C:\Users\Administrator\Desktop\CoProject
```

### Working tree 확인

- [ ] 변경 파일 목록을 확인합니다.

```powershell
git status
```

- [ ] 변경량을 요약해서 확인합니다.

```powershell
git diff --stat
```

- [ ] 변경 파일명만 확인합니다.

```powershell
git diff --name-only
```

### Secret / generated artifact 확인

- [ ] `backend/.env`가 tracked 상태가 아닌지 확인합니다.
- [ ] `.venv/`, `__pycache__/`, `.pytest_cache/`, `.db`, `.sqlite`가 tracked 상태가 아닌지 확인합니다.
- [ ] real API key, SMTP password, token, secret이 docs/code에 포함되지 않았는지 확인합니다.
- [ ] real patient/health data가 tests/docs에 포함되지 않았는지 확인합니다.
- [ ] migration 파일이 누락되지 않았는지 확인합니다.
- [ ] generated cache file이 포함되지 않았는지 확인합니다.
- [ ] docs 변경이 포함되어 있는지 확인합니다.

보조 확인 명령:

```powershell
git ls-files | Select-String ".env|__pycache__|.pytest_cache|.venv|.db|.sqlite"
```

secret 문자열 후보 확인:

```powershell
git diff --name-only | Select-String ".env|secret|password|token|api_key|SMTP_PASSWORD|OPENAI_API_KEY"
```

위 명령은 후보를 찾는 용도입니다. 실제 secret이 들어갔는지는 파일 내용을 직접 확인해야 합니다.

주의:

- `backend/.env.example`은 placeholder 값만 포함해야 합니다.
- `backend/.env`는 commit하면 안 됩니다.
- real `OPENAI_API_KEY`, `SMTP_PASSWORD`, access token, DB password는 어떤 docs/code에도 넣지 않습니다.

## 4. Branch / PR Preparation Checklist

팀 branch 구조:

- `main`: stable/demo only
- `develop`: integration branch
- `feat/...`: personal feature branch

권장 흐름:

- [ ] 현재 branch가 `main` 또는 `develop`이 아닌지 확인합니다.

```powershell
git branch --show-current
```

- [ ] 필요하면 `develop` 기준으로 feature branch를 만듭니다.

```powershell
git checkout develop
git pull origin develop
git checkout -b feat/backend-mvp
```

또는:

```powershell
git checkout -b feat/backend-clean-mvp
```

- [ ] local changes가 feature branch에 있는지 확인합니다.

```powershell
git status
```

- [ ] commit 전 full tests와 Alembic head를 다시 확인합니다.
- [ ] commit message를 명확히 작성합니다.

Commit message suggestion:

```text
Implement clean backend MVP foundation
```

또는:

```text
Complete backend MVP with audit and notification foundation
```

- [ ] feature branch를 push합니다.

```powershell
git push origin feat/backend-mvp
```

- [ ] GitHub에서 `develop` 대상으로 PR을 엽니다.

이 문서 작성 단계에서는 실제 `git push`, commit 생성, PR 생성은 하지 않습니다.

## 5. Documentation Map

- `docs/backend-api-flow.md`
  - backend endpoint flow, role, request/response notes, security notes를 설명합니다.
- `docs/backend-demo-runbook.md`
  - local demo 실행 순서, PowerShell command, placeholder demo limitation을 설명합니다.
- `docs/security-policy.md`
  - backend 보안 경계, ownership, approval gate, AI/email/audit 안전 규칙을 정리합니다.
- `docs/env-setup.md`
  - `.env` 구성, safe placeholder mode, OpenAI opt-in, email provider 상태, DB setup을 설명합니다.
- `docs/backend-pr-summary.md`
  - PR/demo readiness summary, reviewer notes, copyable PR description draft를 제공합니다.
- `docs/frontend-integration-contract.md`
  - frontend 화면별 API contract, role/status matrix, response safety, placeholder limitation을 정리합니다.
- `docs/backend-handoff-checklist.md`
  - handoff, Git safety, PR 준비, final go/no-go 확인용 체크리스트입니다.

## 6. Frontend Handoff Notes

Frontend 팀에 전달할 핵심 사항:

- 보호된 API는 `Authorization: Bearer <token>` header를 사용합니다.
- `GET /api/auth/me` response의 `role`로 `USER` UI와 `ADMIN` UI를 분기합니다.
- `/api/results/*`는 `current_user.id` 기반 endpoint입니다. Admin lookup API가 아닙니다.
- user는 `APPROVED` final result만 볼 수 있습니다.
- user-facing result API는 `AIReport.original_result`를 반환하지 않습니다.
- admin survey response queue/list endpoint는 현재 없습니다.
- `POST /api/admin/ai-reports/from-response/{response_id}`는 기존 `response_id`가 필요합니다.
- notification response는 `recipient`를 반환하지 않습니다.
- `AI_PROVIDER=placeholder`에서는 real AI content가 생성되지 않습니다.
- `EMAIL_PROVIDER=placeholder`에서는 notification status가 `SENT`가 되어도 real email은 발송되지 않습니다.
- local demo나 screenshot에는 real health/patient data를 사용하지 않습니다.
- frontend route guard는 UX 장치이며 backend authorization을 대체하지 않습니다.

## 7. Deferred Items

현재 의도적으로 deferred된 항목:

- Real OpenAI integration test
  - API cost 때문에 opt-in/deferred입니다.
  - normal tests에서는 실행되지 않아야 합니다.
- Real SMTP/Gmail/SendGrid provider
  - 현재 구현되어 있지 않습니다.
  - `EMAIL_PROVIDER=placeholder`가 safe default입니다.
- Notification audit events
  - `NOTIFICATION_SENT`, `NOTIFICATION_FAILED`, `NOTIFICATION_RETRIED` 같은 audit action은 아직 없습니다.
- Admin survey response queue/list endpoint
  - 현재 backend endpoint가 없습니다.
  - 필요하면 별도 Step에서 API 설계/구현해야 합니다.
- Frontend integration
  - backend contract 문서만 준비되어 있고 frontend 구현은 별도입니다.
- Production deployment / secret management
  - production-grade secret manager, CI/CD, cloud deployment는 out of scope입니다.
- Real patient/health data
  - local demo, tests, docs에서 사용하면 안 됩니다.

## 8. PR Reviewer Checklist

Reviewers should check:

- [ ] Authorization / ownership
  - normal `USER`가 admin endpoints를 호출할 수 없는지 확인합니다.
  - user가 다른 user의 survey response/final result를 볼 수 없는지 확인합니다.
- [ ] Approval gate
  - user가 unapproved revision이나 `AIReport.original_result`를 받지 않는지 확인합니다.
  - approval은 admin approve endpoint에서만 일어나는지 확인합니다.
- [ ] Sensitive data exposure
  - password, token, API key, SMTP password, survey answers, prompt, raw provider response가 log/docs/tests에 노출되지 않는지 확인합니다.
- [ ] Audit metadata safety
  - audit metadata가 allowlist 기반이고 sensitive content를 저장하지 않는지 확인합니다.
- [ ] Notification / email safety
  - notification response가 `recipient`를 반환하지 않는지 확인합니다.
  - email body가 report/health detail을 포함하지 않는지 확인합니다.
- [ ] Migrations
  - Alembic head가 `11a8b446b0dc (head)`인지 확인합니다.
  - migration 파일이 누락되지 않았는지 확인합니다.
- [ ] Tests
  - full tests와 MVP happy-path test가 통과하는지 확인합니다.
  - normal tests에서 real OpenAI/email call이 없는지 확인합니다.
- [ ] Docs consistency
  - docs가 실제 endpoint와 provider behavior를 과장하지 않는지 확인합니다.
- [ ] Placeholder provider behavior
  - `AI_PROVIDER=placeholder`, `EMAIL_PROVIDER=placeholder`가 safe default로 유지되는지 확인합니다.

## 9. Final Go / No-Go Checklist

PR 생성 전 최종 확인:

- [ ] Full tests pass
- [ ] `tests/test_mvp_happy_path.py` pass
- [ ] Alembic head is `11a8b446b0dc (head)`
- [ ] No real secrets in code/docs/tests
- [ ] No `backend/.env` tracked
- [ ] No generated artifacts tracked
- [ ] Migration files included
- [ ] Backend docs complete
- [ ] Frontend integration contract complete
- [ ] Deferred items documented
- [ ] Feature branch ready
- [ ] PR description ready
- [ ] No real OpenAI integration test run by default
- [ ] No real email sending in normal tests/default local flow

Go 조건:

- 위 항목이 모두 확인되면 backend MVP handoff와 PR 준비가 가능합니다.

No-Go 조건:

- test failure가 있거나,
- Alembic head가 다르거나,
- secret 또는 real patient/health data가 포함되어 있거나,
- user-facing API가 `AIReport.original_result`를 노출하거나,
- normal test/default local flow에서 real OpenAI/email call이 발생하면 PR 전 수정이 필요합니다.
