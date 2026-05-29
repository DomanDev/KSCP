# Backend API Flow

이 문서는 backend MVP의 주요 API 흐름을 팀원이 빠르게 이해할 수 있도록 정리한 문서입니다.
endpoint path, HTTP method, field name은 코드와 맞추기 위해 English 그대로 표기합니다.

## 1. MVP 전체 흐름

현재 backend MVP의 핵심 흐름은 다음과 같습니다.

```text
USER register/login
-> active survey 조회
-> survey response 제출
-> ADMIN AIReport 생성
-> ADMIN AI generation trigger
-> ADMIN report revision 생성/수정/승인
-> USER approved final result 조회
-> approval 후 notification 생성
-> ADMIN notification send/retry
-> audit log 조회
```

중요한 점은 `AIReport.original_result`와 admin이 수정한 `ReportRevision.revised_result`가 분리되어 있다는 것입니다.
일반 사용자는 raw AI output을 직접 받지 않고, `APPROVED` 상태의 report revision만 최종 결과로 받습니다.

## 2. Role Model

### unauthenticated

로그인하지 않은 요청입니다.

- 허용: `POST /api/auth/register`, `POST /api/auth/login`, `GET /`
- 차단: survey response, result, admin, audit, notification 관련 protected endpoint
- 보안 메모: protected endpoint는 token 없이 호출하면 `401`이 반환됩니다.

### USER

일반 사용자입니다.

- 자신의 survey response 제출/조회 가능
- 자신의 approved final result만 조회 가능
- admin endpoint 접근 불가
- 보안 메모: 다른 사용자의 `survey_response`, `result`는 `404`로 처리해 존재 여부를 노출하지 않습니다.

### ADMIN

관리자입니다.

- AI report 생성/조회/generation trigger 가능
- report revision 생성/수정/승인 가능
- audit log 및 notification 관리 endpoint 접근 가능
- 보안 메모: 모든 admin endpoint는 server-side `ADMIN` 권한 검사를 통과해야 합니다.

## 3. User Auth Flow

### `POST /api/auth/register`

- required auth role: unauthenticated
- purpose: 새 `USER` 계정을 생성합니다.
- request notes: `email`, `password`를 보냅니다.
- response notes: 생성된 사용자 정보를 반환합니다. `password_hash`는 반환하지 않습니다.
- security notes:
  - password는 plain text로 저장하지 않습니다.
  - 성공 시 `USER_REGISTERED` audit event가 생성됩니다.
  - audit metadata에 password나 email body 같은 민감한 request body를 저장하지 않습니다.

### `POST /api/auth/login`

- required auth role: unauthenticated
- purpose: email/password로 로그인하고 access token을 발급합니다.
- request notes: `email`, `password`를 보냅니다.
- response notes: `access_token`, `token_type`을 반환합니다.
- security notes:
  - 실패 시 상세한 계정 존재 여부를 노출하지 않습니다.
  - 성공 시 `USER_LOGGED_IN`, 실패 시 `USER_LOGIN_FAILED` audit event가 생성됩니다.
  - password와 access token은 audit metadata에 저장하지 않습니다.

### `GET /api/auth/me`

- required auth role: authenticated active user
- purpose: 현재 로그인한 사용자 정보를 확인합니다.
- request notes: `Authorization: Bearer <token>` 필요
- response notes: 현재 사용자 정보를 반환합니다.
- security notes: `password_hash`는 반환하지 않습니다.

## 4. Survey Flow

### `GET /api/surveys/active`

- required auth role: USER 또는 ADMIN
- purpose: 현재 active survey와 questions를 조회합니다.
- request notes: token 필요
- response notes: survey metadata와 `questions`를 반환합니다.
- security notes: survey 구조는 민감도가 낮지만 authenticated user만 접근합니다.

### `GET /api/surveys/{survey_id}`

- required auth role: USER 또는 ADMIN
- purpose: 특정 active survey detail을 조회합니다.
- request notes: path parameter `survey_id`
- response notes: survey metadata와 ordered questions를 반환합니다.
- security notes: inactive 또는 없는 survey는 `404`입니다.

### `POST /api/survey-responses`

- required auth role: USER 또는 ADMIN
- purpose: 현재 사용자의 survey answers를 제출합니다.
- request notes:
  - `survey_id`
  - `answers`
- response notes:
  - 생성된 survey response detail을 반환합니다.
  - detail response에는 제출한 `answers`가 포함됩니다.
- security notes:
  - `user_id`는 request body에서 받지 않고 current user에서 결정합니다.
  - 답변은 survey questions 기준으로 검증됩니다.
  - 성공 시 `SURVEY_RESPONSE_SUBMITTED` audit event가 생성됩니다.
  - audit metadata에는 full answers나 free-text answer를 저장하지 않습니다.

### `GET /api/survey-responses/me`

- required auth role: USER 또는 ADMIN
- purpose: 현재 사용자의 survey response 목록을 조회합니다.
- response notes:
  - summary list를 반환합니다.
  - list response에는 full `answers`가 포함되지 않습니다.
- security notes: current user 소유 response만 반환합니다.

### `GET /api/survey-responses/{response_id}`

- required auth role: USER 또는 ADMIN
- purpose: 현재 사용자가 소유한 survey response detail을 조회합니다.
- response notes: owner에게만 full `answers`를 반환합니다.
- security notes:
  - 다른 사용자의 response는 `404`로 처리합니다.
  - admin용 survey response read endpoint는 현재 별도로 구현되어 있지 않습니다.

## 5. Admin AI Report Flow

### `POST /api/admin/ai-reports/from-response/{response_id}`

- required auth role: ADMIN
- purpose: 기존 survey response에서 `PENDING` AIReport를 생성합니다.
- request notes: path parameter `response_id`
- response notes:
  - AIReport admin-safe fields 반환
  - `prompt_input_summary`는 sanitized summary입니다.
  - `original_result`, `token_usage`, `error_message`는 생성 response에서 반환하지 않습니다.
- security notes:
  - `user_id`는 linked SurveyResponse에서 server-side로 복사합니다.
  - active duplicate report는 차단됩니다.
  - full survey answers를 prompt summary나 audit metadata에 저장하지 않습니다.
  - 성공 시 `ADMIN_CREATED_AI_REPORT` audit event가 생성됩니다.

### `GET /api/admin/ai-reports`

- required auth role: ADMIN
- purpose: AIReport 목록을 조회합니다.
- query notes:
  - `skip`
  - `limit`
  - `generation_status`
  - `user_id`
  - `survey_response_id`
- response notes: summary fields만 반환합니다.
- security notes: normal USER는 `403`입니다.

### `GET /api/admin/ai-reports/{report_id}`

- required auth role: ADMIN
- purpose: AIReport detail을 조회합니다.
- response notes:
  - admin detail에는 `prompt_input_summary`, `original_result`, `error_message`, `token_usage`가 포함될 수 있습니다.
- security notes:
  - normal USER에게는 절대 노출되지 않습니다.
  - 성공 시 `ADMIN_VIEWED_AI_REPORT` audit event가 생성됩니다.
  - audit metadata에는 `original_result`, `prompt_input_summary`, `token_usage`를 저장하지 않습니다.

### `POST /api/admin/ai-reports/{report_id}/generate`

- required auth role: ADMIN
- purpose: `PENDING` AIReport에 대해 provider abstraction을 통해 generation workflow를 실행합니다.
- response notes:
  - 성공 시 `generation_status = GENERATED`
  - provider failure 시 `generation_status = FAILED`
- security notes:
  - normal USER는 `403`입니다.
  - non-`PENDING` report는 `409`입니다.
  - real OpenAI call은 default로 실행되지 않습니다.
  - default `AI_PROVIDER=placeholder`는 외부 호출 없이 안전하게 실패합니다.
  - 성공/실패 후 `ADMIN_TRIGGERED_AI_GENERATION` audit event가 생성됩니다.

## 6. Admin Review Flow

### `POST /api/admin/ai-reports/{report_id}/revisions`

- required auth role: ADMIN
- purpose: `GENERATED` AIReport에서 admin report revision을 생성합니다.
- request notes:
  - `revised_result`
  - `revision_note`
- response notes: 생성된 ReportRevision detail 반환
- security notes:
  - `ai_report_id`, `survey_response_id`, `user_id`는 client가 보내지 않고 server가 AIReport에서 복사합니다.
  - `AIReport.original_result`는 변경하지 않습니다.
  - 성공 시 `ADMIN_CREATED_REPORT_REVISION` audit event가 생성됩니다.

### `GET /api/admin/ai-reports/{report_id}/revisions`

- required auth role: ADMIN
- purpose: 특정 AIReport의 revisions를 조회합니다.
- query notes: `skip`, `limit`
- response notes: revision summary list 반환
- security notes: normal USER는 접근할 수 없습니다.

### `GET /api/admin/report-revisions/{revision_id}`

- required auth role: ADMIN
- purpose: revision detail을 조회합니다.
- response notes: `revised_result`, `revision_note`, review metadata 반환
- security notes: normal USER는 접근할 수 없습니다.

### `PATCH /api/admin/report-revisions/{revision_id}`

- required auth role: ADMIN
- purpose: revision content/note/status를 수정합니다.
- request notes:
  - `revised_result`
  - `revision_note`
  - `review_status`
- response notes: 수정된 revision detail 반환
- security notes:
  - 이 endpoint는 `APPROVED`를 설정할 수 없습니다.
  - approval은 별도 endpoint에서만 가능합니다.
  - approved revision은 수정할 수 없습니다.
  - 성공 시 `ADMIN_UPDATED_REPORT_REVISION` audit event가 생성됩니다.

### `POST /api/admin/report-revisions/{revision_id}/approve`

- required auth role: ADMIN
- purpose: `REVISED` revision을 최종 승인합니다.
- response notes:
  - `review_status = APPROVED`
  - `approved_by`, `approved_at`가 server-side로 설정됩니다.
- security notes:
  - 이 endpoint만 `APPROVED`를 설정할 수 있습니다.
  - 한 AIReport에는 하나의 approved revision만 허용됩니다.
  - approval 후 `FINAL_RESULT_READY` notification이 `PENDING`으로 생성됩니다.
  - 성공 시 `ADMIN_APPROVED_REPORT_REVISION` audit event가 생성됩니다.

## 7. User Final Result Flow

### `GET /api/results/me`

- required auth role: authenticated active user
- intended usage: USER final result access
- note: ADMIN token으로 호출하더라도 admin lookup endpoint처럼 동작하지 않습니다. 항상 `current_user.id` 기준으로 ownership filtering을 적용합니다.
- note: 이 flow에는 특정 사용자의 final result를 admin 권한으로 직접 조회하는 admin endpoint가 없습니다.
- purpose: 현재 사용자의 approved final results 목록을 조회합니다.
- response notes:
  - `ReportRevision.review_status = APPROVED`인 결과만 반환합니다.
  - `result`는 `report_revisions.revised_result`입니다.
- security notes:
  - `AIReport.original_result`는 반환하지 않습니다.
  - unapproved revision은 반환하지 않습니다.
  - 다른 사용자의 result는 반환하지 않습니다.

### `GET /api/results/{result_id}`

- required auth role: authenticated active user
- intended usage: USER final result access
- note: ADMIN token으로 호출하더라도 admin lookup endpoint처럼 동작하지 않습니다. 항상 `current_user.id` 기준으로 ownership filtering을 적용합니다.
- note: 이 flow에는 특정 사용자의 final result를 admin 권한으로 직접 조회하는 admin endpoint가 없습니다.
- purpose: 현재 사용자가 소유한 approved final result detail을 조회합니다.
- response notes:
  - `id`
  - `survey_response_id`
  - `ai_report_id`
  - `result`
  - `approved_at`
- security notes:
  - owner가 아니거나 `APPROVED`가 아니면 `404`입니다.
  - `AIReport.original_result`, `prompt_input_summary`, `token_usage`, `error_message`, `revision_note`, admin IDs는 반환하지 않습니다.
  - 성공 시 `USER_VIEWED_FINAL_RESULT` audit event가 생성됩니다.

## 8. Audit Log Flow

### `GET /api/admin/audit-logs`

- required auth role: ADMIN
- purpose: audit log 목록을 조회합니다.
- query notes:
  - `skip`
  - `limit`
  - `action`
  - `actor_user_id`
  - `target_user_id`
  - `target_type`
  - `target_id`
  - `created_from`
  - `created_to`
- response notes: sanitized audit log entries 반환
- security notes:
  - normal USER는 `403`입니다.
  - audit metadata는 allowlist 기반으로 저장됩니다.
  - full survey answers, prompt, original_result, revised_result, final result content, token, API key는 저장하지 않습니다.
  - audit log 조회 자체도 `ADMIN_VIEWED_AUDIT_LOG` audit event로 기록됩니다.

### `GET /api/admin/audit-logs/{audit_log_id}`

- required auth role: ADMIN
- purpose: audit log detail을 조회합니다.
- response notes: 단일 audit log entry 반환
- security notes:
  - normal USER는 `403`입니다.
  - sensitive payload를 join해서 추가로 노출하지 않습니다.
  - 조회 성공 시 `ADMIN_VIEWED_AUDIT_LOG` audit event가 생성됩니다.

## 9. Notification Flow

### Internal: approval 후 notification 생성

- endpoint 여부: 별도 public endpoint가 아니라 `POST /api/admin/report-revisions/{revision_id}/approve` 성공 후 내부적으로 생성됩니다.
- notification type: `FINAL_RESULT_READY`
- channel: `EMAIL`
- initial status: `PENDING`
- security notes:
  - final result content는 notification에 저장하지 않습니다.
  - email body는 report/health detail을 포함하지 않습니다.
  - recipient는 DB에는 저장될 수 있으나 API response에는 반환하지 않습니다.

### `GET /api/admin/notifications`

- required auth role: ADMIN
- purpose: notification 목록을 조회합니다.
- query notes:
  - `skip`
  - `limit`
  - `user_id`
  - `report_revision_id`
  - `notification_type`
  - `channel`
  - `status`
  - `created_from`
  - `created_to`
- response notes: admin notification safe fields 반환
- security notes:
  - `recipient`는 반환하지 않습니다.
  - final result content, revised_result, AI original_result는 반환하지 않습니다.

### `GET /api/admin/notifications/{notification_id}`

- required auth role: ADMIN
- purpose: notification detail을 조회합니다.
- response notes: safe notification detail 반환
- security notes:
  - `recipient`는 반환하지 않습니다.
  - normal USER는 `403`입니다.

### `POST /api/admin/notifications/{notification_id}/send`

- required auth role: ADMIN
- purpose: `PENDING` notification을 provider abstraction으로 전송 처리합니다.
- response notes:
  - default placeholder provider 사용 시 실제 email은 보내지 않고 `SENT`로 mark합니다.
  - provider failure 또는 recipient 누락 시 `FAILED`로 mark합니다.
- security notes:
  - real SMTP/Gmail/SendGrid sending은 아직 구현되어 있지 않습니다.
  - email body는 고정 안전 문구만 사용합니다.
  - response에는 `recipient`와 final result content가 포함되지 않습니다.

### `POST /api/admin/notifications/{notification_id}/retry`

- required auth role: ADMIN
- purpose: `FAILED` notification을 명시적으로 재시도합니다.
- response notes:
  - `FAILED`만 retry 가능
  - `SENT`, `SENDING`, `PENDING`, `SKIPPED`는 `409`
- security notes:
  - retry도 real email을 default로 보내지 않습니다.
  - recipient는 response에 포함하지 않습니다.

## 10. Provider / External Call Notes

- `AI_PROVIDER=placeholder`가 안전한 기본값입니다.
- default 상태에서는 real OpenAI/GPT API call이 발생하지 않습니다.
- real OpenAI integration test는 opt-in이며 기본 test suite에서는 skip됩니다.
- `EMAIL_PROVIDER=placeholder`가 안전한 기본값입니다.
- default 상태에서는 real SMTP/Gmail/SendGrid email이 발송되지 않습니다.
- notification email body는 다음 의미만 전달합니다: 결과가 준비되었으니 로그인해서 확인하라는 안내입니다.
- email body에는 report content, risk level, recommendation, diagnosis, survey answers를 포함하지 않습니다.
