# Frontend Integration Contract

이 문서는 frontend 팀이 현재 backend MVP와 연동할 때 참고할 API 계약서입니다. 화면별로 어떤 API를 호출해야 하는지, 어떤 token/role이 필요한지, 어떤 데이터가 안전하게 render 가능한지, 어떤 데이터는 backend response에서 기대하면 안 되는지 정리합니다.

현재 backend는 `USER` flow와 `ADMIN` flow를 모두 지원합니다. 다만 real OpenAI 호출과 real email 발송은 기본으로 활성화되어 있지 않습니다. 정상 개발과 demo 환경에서는 `AI_PROVIDER=placeholder`, `EMAIL_PROVIDER=placeholder`가 기본이며, backend가 ownership check와 approval gate의 source of truth입니다.

Frontend route guard는 사용자 경험을 위한 장치일 뿐입니다. 권한, 소유권, 승인 여부는 항상 backend response를 기준으로 처리해야 합니다.

## 1. MVP Screen Priority

Frontend MVP는 모든 운영 화면을 한 번에 만들기보다 core user/admin flow를 먼저 연결하는 것이 좋습니다.

Required MVP screens:

- User Register/Login
- Survey
- My Results
- Admin AI Report / Review / Approval flow

Optional or operational screens:

- My Survey Responses
- Admin Audit Log
- Admin Notification

`My Survey Responses`, `Admin Audit Log`, `Admin Notification`은 MVP 안정화와 운영 확인에는 유용하지만, 첫 user demo의 필수 화면은 아닙니다. 특히 `Admin Notification`은 현재 placeholder provider 기반 운영 확인 화면이며 real email delivery 화면이 아닙니다.

## 2. Auth And Token Handling

### `POST /api/auth/register`

- Required role: unauthenticated
- Purpose: normal user 계정을 생성합니다.
- Request notes: email/password 기반 요청입니다.
- Response notes: 생성된 user 정보를 반환하며 `password_hash`는 반환하지 않습니다.
- UI notes: 이미 등록된 email은 `409`가 올 수 있습니다. 사용자에게는 안전한 중복 안내만 표시합니다.

### `POST /api/auth/login`

- Required role: unauthenticated
- Purpose: access token을 발급합니다.
- Request notes: email/password를 보냅니다.
- Response notes: `access_token`, `token_type`을 반환합니다.
- UI notes: login 실패는 generic message로 표시합니다. 계정 존재 여부를 자세히 드러내지 않습니다.

### `GET /api/auth/me`

- Required role: authenticated active user
- Purpose: 현재 token의 user 정보를 확인합니다.
- Response notes: `id`, `email`, `role`, `is_active`, timestamp 계열 정보를 기준으로 UI를 분기합니다.
- UI notes: frontend는 `/api/auth/me` response의 `role`로 `USER` UI와 `ADMIN` UI를 구분합니다.

Frontend가 의존 가능한 주요 fields:

- `id`
- `email`
- `role`
- `is_active`
- `created_at`
- `updated_at`

Token은 팀 정책에 맞는 client storage에 저장하고, 보호된 API 호출 시 다음 header를 보냅니다.

```text
Authorization: Bearer <token>
```

Token을 console log, issue, PR, chat log에 남기지 마십시오. Frontend에서 admin route를 숨기더라도 backend는 별도로 `ADMIN` 권한을 검사합니다.

## 3. USER Screen Contract

### A. User Register/Login Screen

사용 API:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

UI 처리:

- login 실패 시 "이메일 또는 비밀번호를 확인해 주세요"처럼 generic message를 표시합니다.
- inactive user는 backend에서 `403`을 반환할 수 있습니다.
- account existence를 추측할 수 있는 상세 메시지는 피합니다.
- token과 password는 화면, log, analytics event에 남기지 않습니다.

### B. Survey Screen

사용 API:

- `GET /api/surveys/active`
- `GET /api/surveys/{survey_id}`
- `POST /api/survey-responses`

`GET /api/surveys/active`와 `GET /api/surveys/{survey_id}`는 survey metadata와 `questions`를 반환합니다. Frontend는 backend가 주는 `question_key`, `question_text`, `question_type`, `options`, `is_required`, `display_order`를 기준으로 form을 render합니다.

Frontend가 의존 가능한 주요 fields for `GET /api/surveys/active`:

- `id`
- `title`
- `description`
- `version`
- `is_active`
- `questions`
- `questions[].id`
- `questions[].question_key`
- `questions[].question_text`
- `questions[].question_type`
- `questions[].options`
- `questions[].is_required`
- `questions[].display_order`

`POST /api/survey-responses` 요청은 현재 로그인한 user 기준으로 저장됩니다. Frontend는 `user_id`를 보내면 안 됩니다.

예시 shape:

```json
{
  "survey_id": "<survey_id>",
  "answers": {
    "question_key": "answer value"
  }
}
```

UI 처리:

- `answers` object는 backend question의 `question_key`를 기준으로 구성합니다.
- backend validation error는 안전하게 표시합니다.
- real health/patient data는 local demo에서 사용하지 않습니다.
- survey submit 성공 후에는 response id를 저장하거나 결과 대기 화면으로 이동할 수 있습니다.

Frontend가 의존 가능한 주요 fields for `POST /api/survey-responses`:

- `id`
- `user_id`
- `survey_id`
- `status`
- `answers`
- `submitted_at`
- `created_at`
- `updated_at`

### C. My Survey Responses Screen Optional

사용 API:

- `GET /api/survey-responses/me`
- `GET /api/survey-responses/{response_id}`

`GET /api/survey-responses/me`는 현재 user의 response summary 목록을 반환합니다. List response에는 full `answers`가 포함되지 않습니다.

`GET /api/survey-responses/{response_id}`는 owner-only detail endpoint입니다. 다른 user의 response id를 요청하면 `404`로 처리될 수 있습니다.

UI 처리:

- list에서는 `id`, `survey_id`, `status`, `submitted_at`, `created_at`, `updated_at` 중심으로 표시합니다.
- detail 화면에서만 `answers`를 render합니다.
- `user_id`를 request body나 query로 보내지 않습니다.

### D. My Results Screen

사용 API:

- `GET /api/results/me`
- `GET /api/results/{result_id}`

이 endpoint들은 authenticated active-user endpoint입니다. 의도된 사용처는 `USER` final result access입니다.

중요한 동작:

- backend는 항상 `current_user.id`로 ownership filtering을 수행합니다.
- `GET /api/results/me`는 현재 user의 `APPROVED` final result만 반환합니다.
- `GET /api/results/{result_id}`는 현재 user 소유의 `APPROVED` result만 반환합니다.
- empty list는 아직 승인된 결과가 없다는 뜻입니다.
- even if an `ADMIN` token calls this endpoint, it does not act as an admin lookup endpoint; results are filtered by `current_user.id`.
- 이 flow에는 admin이 특정 user의 final result를 직접 조회하는 admin endpoint가 없습니다.

Response notes:

- `result`는 approved `ReportRevision.revised_result`에서 온 final result입니다.
- backend는 user-facing result API에서 `AIReport.original_result`를 반환하지 않습니다.
- unapproved revision은 user response에 포함되지 않습니다.

Frontend가 의존 가능한 주요 fields for `GET /api/results/me`:

- `id`
- `survey_response_id`
- `ai_report_id`
- `result`
- `approved_at`
- `created_at`
- `updated_at`

Frontend가 의존 가능한 주요 fields for `GET /api/results/{result_id}`:

- `id`
- `survey_response_id`
- `ai_report_id`
- `result`
- `approved_at`
- `created_at`
- `updated_at`

UI 처리:

- empty list일 때는 "아직 승인된 결과가 없습니다" 같은 waiting state를 표시합니다.
- `404`는 result가 없거나 현재 user 소유가 아니거나 아직 승인되지 않았다는 뜻으로 처리합니다.
- raw AI output을 user 화면에 표시하면 안 됩니다.

## 4. ADMIN Screen Contract

모든 `/api/admin/*` endpoint는 `ADMIN` 권한이 필요합니다. Normal `USER` token은 `403`을 받아야 합니다.

### A. Admin AI Report Screen

사용 API:

- `POST /api/admin/ai-reports/from-response/{response_id}`
- `GET /api/admin/ai-reports`
- `GET /api/admin/ai-reports/{report_id}`
- `POST /api/admin/ai-reports/{report_id}/generate`

UI 처리:

- admin-only 화면에서만 접근시킵니다.
- `POST /api/admin/ai-reports/from-response/{response_id}`는 survey response에서 `PENDING` AIReport를 생성합니다.
- 현재 backend는 dedicated admin survey response queue/list endpoint를 제공하지 않습니다.
- `POST /api/admin/ai-reports/from-response/{response_id}`는 이미 존재하는 `response_id`가 필요합니다.
- demo/test에서는 `response_id`를 user submission flow 또는 E2E test setup에서 얻을 수 있습니다.
- frontend에서 admin "submitted responses queue" 화면이 필요하다면 나중에 별도 backend endpoint를 추가해야 합니다. 현재 문서에서는 존재하지 않는 endpoint를 만들거나 가정하지 않습니다.
- `GET /api/admin/ai-reports`는 pagination/filter 기반 list 화면에 사용합니다.
- `GET /api/admin/ai-reports/{report_id}`는 admin detail 화면이며 `original_result`, `prompt_input_summary`, `token_usage`, `error_message` 같은 내부 fields가 포함될 수 있습니다.
- `POST /api/admin/ai-reports/{report_id}/generate`는 `PENDING` report만 처리합니다.
- default `AI_PROVIDER=placeholder`에서는 real content가 생성되지 않거나 `FAILED`가 될 수 있습니다.
- no-cost full success flow는 manual placeholder API가 아니라 `tests/test_mvp_happy_path.py`의 fake provider path로 검증됩니다.
- provider secret, raw prompt, full survey answers는 UI에 노출하지 않습니다.

Frontend가 의존 가능한 주요 fields for `GET /api/admin/ai-reports`:

- `id`
- `survey_response_id`
- `user_id`
- `provider`
- `model_name`
- `prompt_version`
- `generation_status`
- `created_at`
- `updated_at`
- `generated_at`

Frontend가 의존 가능한 주요 fields for `GET /api/admin/ai-reports/{report_id}`:

- `id`
- `survey_response_id`
- `user_id`
- `provider`
- `model_name`
- `prompt_version`
- `generation_status`
- `prompt_input_summary`
- `original_result`
- `error_message`
- `token_usage`
- `created_at`
- `updated_at`
- `generated_at`

Admin raw AI output handling:

- `original_result`는 admin review reference only입니다.
- `original_result`를 `USER` screens로 전달하지 않습니다.
- `original_result`를 notification UI에 넣지 않습니다.
- `original_result`를 audit metadata에 포함하지 않습니다.
- raw AI output에 대한 copy/export/download 기능은 별도 security review 없이 추가하지 않습니다.

### B. Admin Review Screen

사용 API:

- `POST /api/admin/ai-reports/{report_id}/revisions`
- `GET /api/admin/ai-reports/{report_id}/revisions`
- `GET /api/admin/report-revisions/{revision_id}`
- `PATCH /api/admin/report-revisions/{revision_id}`
- `POST /api/admin/report-revisions/{revision_id}/approve`

UI 처리:

- `POST /api/admin/ai-reports/{report_id}/revisions`는 admin revision draft를 생성합니다.
- `GET /api/admin/ai-reports/{report_id}/revisions`는 특정 AIReport의 revision 목록을 보여줍니다.
- `GET /api/admin/report-revisions/{revision_id}`는 revision detail을 보여줍니다.
- `PATCH /api/admin/report-revisions/{revision_id}`는 `revised_result`, `revision_note`, `review_status`를 수정할 수 있습니다.
- `PATCH`는 `APPROVED`를 설정할 수 없습니다.
- `POST /api/admin/report-revisions/{revision_id}/approve`만 `review_status=APPROVED`를 설정합니다.
- 현재 정책상 `REVISED` revision만 approve 가능합니다.
- approval이 성공하면 user-facing result가 열리고 `PENDING` notification이 생성됩니다.

Security notes:

- `AIReport.original_result`는 admin/internal 자료입니다.
- user가 볼 final result는 approved `ReportRevision.revised_result`입니다.
- `revision_note`는 admin 내부 메모일 수 있으므로 user UI에 노출하지 않습니다.

### C. Admin Audit Log Screen

사용 API:

- `GET /api/admin/audit-logs`
- `GET /api/admin/audit-logs/{audit_log_id}`

UI 처리:

- admin-only 화면입니다.
- list endpoint는 `skip`, `limit`, `action`, `actor_user_id`, `target_user_id`, `target_type`, `target_id`, `created_from`, `created_to` filter를 지원합니다.
- audit metadata는 allowlist 기반으로 sanitized 된 값입니다.
- full survey answers, `AIReport.original_result`, `ReportRevision.revised_result`, final result content, prompt, token, provider secret은 audit log response에서 기대하지 않습니다.
- audit log detail을 조회하는 행위도 `ADMIN_VIEWED_AUDIT_LOG`로 기록될 수 있습니다.

Frontend가 의존 가능한 주요 fields for `GET /api/admin/audit-logs`:

- `id`
- `actor_user_id`
- `actor_role`
- `action`
- `target_type`
- `target_id`
- `target_user_id`
- `request_id`
- `ip_address`
- `user_agent`
- `metadata`
- `created_at`

### D. Admin Notification Screen

사용 API:

- `GET /api/admin/notifications`
- `GET /api/admin/notifications/{notification_id}`
- `POST /api/admin/notifications/{notification_id}/send`
- `POST /api/admin/notifications/{notification_id}/retry`

UI 처리:

- admin-only 화면입니다.
- `GET /api/admin/notifications`는 `skip`, `limit`, `user_id`, `report_revision_id`, `notification_type`, `channel`, `status`, `created_from`, `created_to` filter를 지원합니다.
- notification response는 `recipient`를 의도적으로 반환하지 않습니다.
- `POST /api/admin/notifications/{notification_id}/send`는 `PENDING` notification만 처리합니다.
- `POST /api/admin/notifications/{notification_id}/retry`는 `FAILED` notification만 처리합니다.
- `EMAIL_PROVIDER=placeholder`에서는 status가 `SENT`가 될 수 있지만 실제 email은 발송되지 않습니다.

Frontend가 의존 가능한 주요 fields for `GET /api/admin/notifications`:

- `id`
- `user_id`
- `report_revision_id`
- `notification_type`
- `channel`
- `status`
- `subject`
- `message_template`
- `provider`
- `provider_message_id`
- `error_message`
- `sent_at`
- `created_at`
- `updated_at`

`recipient`는 intentionally hidden field입니다. List/detail/send/retry response에서 raw recipient를 기대하지 마십시오.

Notification status values:

- `PENDING`
- `SENDING`
- `SENT`
- `FAILED`
- `SKIPPED`

## 5. Role And Status Matrix

| Endpoint group | Required role | Common success status | Common failure status | UI behavior |
| --- | --- | --- | --- | --- |
| Auth | unauthenticated 또는 authenticated active user | `200`, `201` | `401`, `403`, `409`, `422` | register/login form과 current user 확인에 사용합니다. Login 실패는 generic message로 처리합니다. |
| Survey | authenticated active user | `200`, `201` | `401`, `404`, `422` | survey form render, submit, 내 response 조회에 사용합니다. |
| Results | authenticated active user | `200` | `401`, `404` | current user의 approved result만 보여줍니다. Empty list는 waiting state입니다. |
| Admin AI reports | `ADMIN` | `200`, `201` | `401`, `403`, `404`, `409`, `500` | admin report queue/detail/generation 화면에 사용합니다. Placeholder 실패 가능성을 표시합니다. |
| Admin revisions | `ADMIN` | `200`, `201` | `401`, `403`, `404`, `409`, `422` | review draft, edit, approval gate 화면에 사용합니다. |
| Audit logs | `ADMIN` | `200` | `401`, `403`, `404`, `400` | sanitized audit history를 보여줍니다. Sensitive payload를 기대하지 않습니다. |
| Notifications | `ADMIN` | `200` | `401`, `403`, `404`, `409`, `400` | notification 상태 확인, placeholder send/retry trigger에 사용합니다. |

## 6. Important Status Values

### AIReport `generation_status`

- `PENDING`: generation trigger 대기 상태입니다.
- `GENERATING`: generation 진행 중 상태입니다.
- `GENERATED`: provider output이 구조 검증을 통과해 저장된 상태입니다.
- `FAILED`: generation 실패 상태입니다.

Frontend display:

- `PENDING`, `GENERATING`: 대기 또는 진행 중 UI를 표시합니다.
- `GENERATED`: admin review를 시작할 수 있는 상태로 표시합니다.
- `FAILED`: safe failure message를 표시하고 admin action이 필요한 상태로 둡니다.

### ReportRevision `review_status`

- `DRAFT`: admin draft 상태입니다.
- `UNDER_REVIEW`: review 진행 중입니다.
- `REVISED`: approval 가능한 수정 완료 상태입니다.
- `APPROVED`: user-facing result로 공개 가능한 상태입니다.
- `REJECTED`: 승인 불가 또는 폐기 상태입니다.

Frontend display:

- `DRAFT`, `UNDER_REVIEW`: 작업 중 상태로 표시합니다.
- `REVISED`: approve button을 활성화할 수 있습니다.
- `APPROVED`: 완료 상태입니다.
- `REJECTED`: terminal 또는 별도 admin 조치 필요 상태로 표시합니다.

### Notification `status`

- `PENDING`: send trigger 가능 상태입니다.
- `SENDING`: 발송 처리 중 상태입니다.
- `SENT`: 발송 workflow 완료 상태입니다. Placeholder provider에서는 실제 email delivery가 아닙니다.
- `FAILED`: retry 가능 상태입니다.
- `SKIPPED`: 발송하지 않기로 처리된 상태입니다.

Frontend display:

- `PENDING`, `SENDING`: waiting 또는 in-progress state를 표시합니다.
- `FAILED`: safe failure message와 retry action을 표시합니다.
- `SENT`: completed state를 표시합니다.
- result list가 비어 있으면 "아직 승인된 결과가 없습니다" 같은 문구를 사용합니다.

## 7. Response Safety And Fields Frontend Should Not Expect

User-facing APIs에서 다음 fields를 기대하지 마십시오.

- `AIReport.original_result`
- `prompt_input_summary`
- `token_usage`
- AI provider `error_message`
- `revision_note`
- `approved_by`
- `reviewed_by`
- notification `recipient`
- list response의 full survey answers

Admin detail APIs는 일부 internal fields를 반환할 수 있습니다. 그러나 그 fields는 admin page에서만 render해야 하며, user page나 notification UI로 전달하면 안 됩니다.

Frontend가 별도로 조합하거나 노출하면 안 되는 데이터:

- raw AI output
- full prompt
- full survey answers in audit/notification UI
- final result content in notification message
- provider raw response
- stack trace
- token 또는 API key

## 8. Error Handling Guide

- `400`: invalid filter, invalid status value, invalid input입니다. Form validation 또는 filter validation message를 안전하게 표시합니다.
- `401`: 로그인하지 않았거나 token이 invalid/expired 된 상태입니다. Login 화면으로 이동시키거나 re-auth flow를 시작합니다.
- `403`: 로그인은 되었지만 role이 부족합니다. Normal `USER`가 admin endpoint를 호출한 경우입니다.
- `404`: resource가 없거나 current user 소유가 아니거나, user에게 공개되지 않는 상태입니다. Ownership enumeration을 막기 위해 user 화면에서는 상세 원인을 추측하지 않습니다.
- `409`: invalid state transition, duplicate resource, already approved 같은 conflict입니다. Admin 화면에서는 다음 가능한 action을 안내합니다.
- `422`: FastAPI/Pydantic validation error입니다. Field 단위 오류를 안전하게 표시합니다.

`400`과 `422` 처리 기준:

- 일부 admin filters는 enum-like query value가 잘못되면 `400`을 반환합니다.
- Request body schema validation은 `422`를 반환할 수 있습니다.
- Frontend는 두 경우 모두 사용자가 수정 가능한 input/validation error로 처리할 수 있습니다.
- 다만 raw debug payload, stack trace, request body 전체를 화면이나 log에 표시하면 안 됩니다.

Backend validation errors는 그대로 debug log에 남기지 말고, 화면에는 필요한 수준만 표시합니다. Password, token, survey answer, result content는 error tracking payload에 포함하지 않습니다.

## 9. Placeholder And Demo Limitations

### AI provider

`AI_PROVIDER=placeholder`는 real OpenAI를 호출하지 않습니다. 따라서 pure manual frontend demo만으로는 real generated report content flow를 끝까지 만들 수 없습니다.

Demo 선택지는 다음과 같습니다.

- No-cost full flow: `tests/test_mvp_happy_path.py`의 fake provider 기반 flow로 전체 성공 path를 검증합니다.
- Manual partial API flow: register, survey, AIReport creation, placeholder generation failure까지 보여주고, full approval/result/notification path는 E2E test로 설명합니다.
- Real OpenAI flow: 팀 승인, API key 설정, 비용 수용 후 opt-in으로만 진행합니다.

### Email provider

`EMAIL_PROVIDER=placeholder`는 real email을 보내지 않습니다. Admin notification send API는 status를 `SENT`로 바꿀 수 있지만 실제 email delivery는 없습니다.

Frontend demo에서는 AI/email 기능을 mocked 또는 placeholder로 명확히 표시해야 합니다. Real provider가 명시적으로 활성화되지 않은 상태에서 실제 생성/발송이 된다고 설명하면 안 됩니다.

## 10. Security Reminders For Frontend

- Token을 console, analytics, Sentry payload, PR, issue, chat log에 남기지 않습니다.
- Admin token을 hardcode하지 않습니다.
- Hidden/internal fields를 user 화면에 노출하지 않습니다.
- `USER` 화면에는 raw AI output이나 `AIReport.original_result`를 표시하지 않습니다.
- Notification UI message에는 final result content, risk level, recommendation, diagnosis, survey answer를 포함하지 않습니다.
- Approved result page 외부에서 final result content를 preview하지 않습니다.
- Local demo에 real health/patient data를 사용하지 않습니다.
- Frontend route guard는 backend authorization을 대체하지 않습니다.
- `404` ownership case에서 "다른 사용자의 결과가 존재합니다" 같은 표현을 하지 않습니다.
- Backend가 반환하지 않는 sensitive/internal field를 frontend state에 임의로 만들어 보관하지 않습니다.

## 11. Implementation Notes For Frontend Team

- API base URL, token storage 방식, refresh 정책은 팀 frontend convention에 맞춥니다.
- Admin page와 user page는 route와 state를 분리합니다.
- Admin APIs에서 받은 internal fields는 admin-only component 안에서만 사용합니다.
- User result rendering은 `GET /api/results/me` 또는 `GET /api/results/{result_id}` response만 신뢰합니다.
- Notification은 result delivery가 아니라 availability notice입니다. 사용자는 로그인 후 approved result endpoint에서 내용을 확인해야 합니다.
- Audit log와 notification admin screen은 operational view이며, sensitive content viewer가 아닙니다.
