# BACKEND_PLAN.md

## 1. Purpose of This Document

This document defines the backend implementation plan for the healthcare survey-based AI report platform MVP.

It should be read together with:

* `PROJECT_OVERVIEW.md`
* `AI_CONTEXT.md`

This document focuses on backend modules, database table candidates, API candidates, workflow status, and implementation order.

---

## 2. Backend Goal

The backend must support the following core MVP workflow:

```text
User signs up
→ User logs in
→ User submits healthcare survey
→ Backend stores survey response
→ Backend generates AI report using GPT API
→ Admin reviews AI-generated report
→ Admin revises report if needed
→ Admin approves final report
→ User views approved final result
```

The backend must prioritize:

1. Security
2. Data privacy
3. Correctness
4. Traceability
5. Maintainability

---

## 3. Recommended Backend Stack

* Python
* FastAPI
* PostgreSQL
* SQLAlchemy
* Alembic
* Pydantic
* JWT or secure session-based authentication
* GPT API for MVP AI report generation
* Redis as optional future queue/cache layer

Redis should not be introduced before the core backend workflow is stable unless the team explicitly decides to use it for background AI jobs or rate limiting.

---

## 4. Recommended Backend Directory Structure

Suggested structure:

```text
backend/
  app/
    main.py

    core/
      config.py
      security.py
      logging.py
      exceptions.py

    db/
      session.py
      base.py

    models/
      user.py
      survey.py
      survey_question.py
      survey_response.py
      ai_report.py
      report_revision.py
      audit_log.py
      notification.py

    schemas/
      auth.py
      user.py
      survey.py
      survey_response.py
      ai_report.py
      admin.py
      audit_log.py
      notification.py

    api/
      deps.py
      routes/
        auth.py
        users.py
        surveys.py
        responses.py
        ai_reports.py
        admin.py
        notifications.py

    services/
      auth_service.py
      user_service.py
      survey_service.py
      response_service.py
      ai_service.py
      report_service.py
      admin_review_service.py
      audit_service.py
      notification_service.py

    repositories/
      user_repository.py
      survey_repository.py
      response_repository.py
      report_repository.py
      audit_repository.py

    utils/
      datetime.py
      masking.py
      pagination.py

  alembic/
  tests/
  requirements.txt
  .env.example
```

The exact structure may be adjusted depending on the existing project, but security-critical logic should remain centralized.

---

## 5. Core Backend Modules

### 5.1 Auth Module

Responsibilities:

* User registration
* User login
* Password hashing
* Token/session issuance
* Current user lookup
* Role-based access checks

Security requirements:

* Never store plain text passwords
* Never return password hashes in API responses
* Use environment variable for JWT secret or session secret
* Enforce role checks on admin APIs
* Keep authentication logic centralized

Suggested files:

```text
models/user.py
schemas/auth.py
api/routes/auth.py
services/auth_service.py
core/security.py
api/deps.py
```

---

### 5.2 User Module

Responsibilities:

* Store user profile
* Store user role
* Provide current user information
* Support basic user management if needed

MVP user roles:

```text
USER
ADMIN
```

Optional future roles:

```text
QA_ADMIN
SUPER_ADMIN
CARE_MANAGER
```

For the MVP, avoid complex role hierarchies unless required.

---

### 5.3 Survey Module

Responsibilities:

* Provide fixed survey structure
* Store survey metadata
* Store survey questions if database-managed
* Allow frontend to fetch active survey

MVP assumption:

* One fixed healthcare survey is enough
* Dynamic survey builder is out of initial MVP scope

Possible implementation options:

1. Store survey questions in the database
2. Store fixed survey questions in backend config or seed data

Recommended MVP approach:

* Store survey and survey questions in PostgreSQL
* Seed initial survey data
* Keep admin survey editing out of scope for the first MVP

---

### 5.4 Survey Response Module

Responsibilities:

* Accept survey responses from authenticated users
* Validate submitted answers
* Store answers in PostgreSQL
* Associate response with user
* Track response status
* Prevent users from accessing other users' responses

Recommended design:

* Store flexible answers in JSONB
* Store relational metadata separately

Example status:

```text
SUBMITTED
AI_GENERATING
AI_GENERATED
UNDER_REVIEW
REVISED
APPROVED
DELIVERED
```

---

### 5.5 AI Report Module

Responsibilities:

* Generate AI report from submitted survey response
* Use GPT API for MVP
* Store original AI-generated result
* Store AI generation metadata
* Track AI generation failures
* Keep AI provider replaceable

Important rule:

Direct GPT API calls should not be scattered across route handlers.

Use an AI service abstraction:

```text
ReportGenerationService
→ AIProvider
  → GPTProvider
  → FutureSnowflakeProvider
```

For MVP, only `GPTProvider` needs to be implemented.

---

### 5.6 Admin Review Module

Responsibilities:

* Allow admins to view submitted survey responses
* Allow admins to view AI-generated reports
* Allow admins to revise AI-generated reports
* Allow admins to approve final reports
* Preserve original and revised report versions
* Log admin actions

Security requirements:

* All admin routes must require admin role
* Admin access to sensitive user data must be audit logged
* Normal users must not access admin APIs
* Original AI output must not be overwritten

---

### 5.7 Report Revision Module

Responsibilities:

* Store administrator modifications
* Store revision notes
* Store reviewer identity
* Preserve original AI report
* Support future learning data construction

Recommended revision data:

```text
original_ai_result
revised_result
revision_note
reviewed_by
reviewed_at
approved_by
approved_at
```

---

### 5.8 Final Result Module

Responsibilities:

* Provide approved final result to the user
* Prevent users from viewing unapproved AI results
* Allow result download in future

MVP rule:

Users can only access reports with status:

```text
APPROVED
DELIVERED
```

Users must not access:

```text
AI_GENERATED
UNDER_REVIEW
REVISED
```

unless the revised report has been explicitly approved.

---

### 5.9 Audit Log Module

Responsibilities:

* Record sensitive actions
* Record admin access to survey/report data
* Record report approval
* Record user result view
* Avoid storing sensitive content in logs

Recommended audit events:

```text
USER_REGISTERED
USER_LOGGED_IN
SURVEY_SUBMITTED
AI_REPORT_GENERATION_STARTED
AI_REPORT_GENERATED
AI_REPORT_GENERATION_FAILED
ADMIN_VIEWED_SURVEY_RESPONSE
ADMIN_VIEWED_AI_REPORT
ADMIN_REVISED_REPORT
ADMIN_APPROVED_REPORT
USER_VIEWED_FINAL_REPORT
NOTIFICATION_SENT
```

---

### 5.10 Notification Module

Responsibilities:

* Notify user when final report is approved
* MVP should prioritize email notification
* SMS and KakaoTalk are future work

Notification should be triggered after report approval.

MVP options:

1. Implement email sending directly after approval
2. Store notification record and send later
3. Use background task

Recommended MVP approach:

* Store notification record
* Send email if SMTP configuration exists
* Do not block the core approval flow if email sending fails

---

## 6. Candidate Database Tables

### 6.1 users

Purpose:

Stores user account information.

Candidate columns:

```text
id
email
password_hash
name
phone_number
role
is_active
is_verified
created_at
updated_at
```

Notes:

* `password_hash` must never be returned in API responses.
* `role` can be `USER` or `ADMIN` for MVP.
* Phone number may be optional for MVP.

---

### 6.2 surveys

Purpose:

Stores survey metadata.

Candidate columns:

```text
id
title
description
version
is_active
created_at
updated_at
```

Notes:

* MVP may use one active survey.
* Versioning is useful if survey questions change later.

---

### 6.3 survey_questions

Purpose:

Stores questions belonging to a survey.

Candidate columns:

```text
id
survey_id
question_key
question_text
question_type
options
is_required
display_order
created_at
updated_at
```

Possible question types:

```text
TEXT
TEXTAREA
NUMBER
SINGLE_CHOICE
MULTIPLE_CHOICE
BOOLEAN
DATE
```

`options` may be stored as JSONB.

---

### 6.4 survey_responses

Purpose:

Stores user-submitted survey answers.

Candidate columns:

```text
id
user_id
survey_id
answers
status
submitted_at
created_at
updated_at
```

Notes:

* `answers` can be PostgreSQL JSONB.
* `status` should be connected to the report workflow.
* Do not store unnecessary personal data if it is not required.

---

### 6.5 ai_reports

Purpose:

Stores AI-generated report results.

Candidate columns:

```text
id
survey_response_id
user_id
provider
model_name
prompt_version
prompt_input_summary
original_result
generation_status
error_message
token_usage
generated_at
created_at
updated_at
```

Notes:

* `original_result` can be JSONB or TEXT.
* Avoid storing full sensitive prompt content if not necessary.
* If storing prompt-related data, prefer summarized or masked data.

---

### 6.6 report_revisions

Purpose:

Stores administrator-reviewed and revised report content.

Candidate columns:

```text
id
ai_report_id
survey_response_id
revised_result
revision_note
review_status
reviewed_by
approved_by
reviewed_at
approved_at
created_at
updated_at
```

Possible `review_status` values:

```text
UNDER_REVIEW
REVISED
APPROVED
REJECTED
```

Notes:

* Original AI result should remain in `ai_reports`.
* Administrator-revised version should be stored here.
* Final approved result should be determined from approved revision.

---

### 6.7 audit_logs

Purpose:

Stores security and traceability events.

Candidate columns:

```text
id
actor_id
actor_role
action
target_type
target_id
request_id
ip_address
user_agent
metadata
created_at
```

Notes:

* `metadata` should not include full sensitive content.
* Use masking when needed.
* Admin access to user survey/report data should be logged.

---

### 6.8 notifications

Purpose:

Stores notification attempts.

Candidate columns:

```text
id
user_id
report_revision_id
channel
recipient
status
error_message
sent_at
created_at
updated_at
```

Possible channels:

```text
EMAIL
SMS
KAKAO
```

MVP should use:

```text
EMAIL
```

Possible statuses:

```text
PENDING
SENT
FAILED
```

---

## 7. Candidate API Endpoints

API paths are examples and may be adjusted.

---

### 7.1 Auth APIs

```text
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
```

Responsibilities:

* Register user
* Log in user
* Return current authenticated user
* Support logout if token/session design requires it

Security:

* Login response may return access token or set secure cookie depending on chosen auth design.
* Password hash must not be exposed.

---

### 7.2 User APIs

```text
GET /api/users/me
PATCH /api/users/me
```

Responsibilities:

* Get current user profile
* Update limited profile fields

Security:

* User can access only their own profile.
* Role changes must not be available to normal users.

---

### 7.3 Survey APIs

```text
GET /api/surveys/active
GET /api/surveys/{survey_id}
```

Responsibilities:

* Return active survey
* Return survey questions

Security:

* Survey metadata is not highly sensitive.
* Still validate survey ID and active status.

---

### 7.4 Survey Response APIs

```text
POST /api/survey-responses
GET  /api/survey-responses/me
GET  /api/survey-responses/{response_id}
```

Responsibilities:

* Submit survey answers
* View user's own submissions
* View one response if owner

Security:

* A user must not access another user's response.
* Submitted answers should be validated.

---

### 7.5 AI Report APIs

Internal or admin-triggered options:

```text
POST /api/ai-reports/from-response/{response_id}
GET  /api/ai-reports/{report_id}
```

MVP recommendation:

* AI report generation may be triggered automatically after survey submission.
* Admin-only manual retry endpoint can be added later.

Security:

* Normal users should not access raw AI reports.
* AI-generated report should not be shown to users before approval.

---

### 7.6 User Final Result APIs

```text
GET /api/results/me
GET /api/results/{result_id}
```

Responsibilities:

* User views approved final report
* User can access only their own approved result

Security:

* Only approved or delivered results should be returned.
* Unapproved reports must not be exposed.

---

### 7.7 Admin APIs

```text
GET   /api/admin/survey-responses
GET   /api/admin/survey-responses/{response_id}
GET   /api/admin/ai-reports
GET   /api/admin/ai-reports/{report_id}
POST  /api/admin/ai-reports/{report_id}/review
PATCH /api/admin/report-revisions/{revision_id}
POST  /api/admin/report-revisions/{revision_id}/approve
```

Responsibilities:

* View submitted survey responses
* View AI-generated reports
* Create or update report revision
* Approve final result

Security:

* All endpoints require admin role.
* Admin access must be audit logged.
* Use pagination for list endpoints.

---

### 7.8 Audit Log APIs

```text
GET /api/admin/audit-logs
```

Responsibilities:

* Admin can review audit logs

Security:

* Admin-only
* Pagination required
* Do not expose sensitive metadata

---

### 7.9 Notification APIs

```text
POST /api/admin/report-revisions/{revision_id}/notify
GET  /api/admin/notifications
```

Responsibilities:

* Trigger user notification after approval
* View notification history

MVP alternative:

* Notification can be automatically triggered when admin approves report.

---

## 8. Workflow Status Design

### 8.1 Survey Response Status

Recommended statuses:

```text
SUBMITTED
AI_GENERATING
AI_GENERATED
AI_FAILED
UNDER_REVIEW
REVISED
APPROVED
DELIVERED
```

### 8.2 Status Meaning

```text
SUBMITTED
```

User submitted survey response.

```text
AI_GENERATING
```

Backend is generating AI report.

```text
AI_GENERATED
```

AI report was successfully generated.

```text
AI_FAILED
```

AI report generation failed.

```text
UNDER_REVIEW
```

Admin is reviewing the report.

```text
REVISED
```

Admin has revised the AI-generated result.

```text
APPROVED
```

Admin has approved the final result.

```text
DELIVERED
```

User has been notified or final result delivery has been completed.

---

## 9. Valid Status Transitions

Recommended valid transitions:

```text
SUBMITTED → AI_GENERATING
AI_GENERATING → AI_GENERATED
AI_GENERATING → AI_FAILED
AI_FAILED → AI_GENERATING
AI_GENERATED → UNDER_REVIEW
UNDER_REVIEW → REVISED
UNDER_REVIEW → APPROVED
REVISED → APPROVED
APPROVED → DELIVERED
```

Invalid examples:

```text
SUBMITTED → APPROVED
AI_GENERATING → DELIVERED
AI_FAILED → APPROVED
UNDER_REVIEW → DELIVERED
```

The backend should enforce valid status transitions.

---

## 10. AI Report Generation Flow

Recommended flow:

```text
1. User submits survey response.
2. Backend validates answers.
3. Backend stores survey response with status SUBMITTED.
4. Backend changes status to AI_GENERATING.
5. Backend prepares AI prompt using survey answers.
6. Backend calls GPT API.
7. Backend stores original AI result.
8. Backend changes status to AI_GENERATED.
9. Admin reviews AI report.
```

Failure flow:

```text
1. GPT API call fails.
2. Backend stores error metadata.
3. Backend changes status to AI_FAILED.
4. Admin or system can retry later.
```

Important:

* AI failures should not delete survey responses.
* AI result generation should be retryable.

---

## 11. Admin Review Flow

Recommended flow:

```text
1. Admin opens submitted response list.
2. Backend logs ADMIN_VIEWED_SURVEY_RESPONSE.
3. Admin opens AI-generated report.
4. Backend logs ADMIN_VIEWED_AI_REPORT.
5. Admin reviews report.
6. Admin modifies result if needed.
7. Backend stores revised result in report_revisions.
8. Backend logs ADMIN_REVISED_REPORT.
9. Admin approves final version.
10. Backend changes status to APPROVED.
11. Backend logs ADMIN_APPROVED_REPORT.
```

Important:

* Do not overwrite original AI result.
* Store revised result separately.
* Store reviewer and approver IDs.

---

## 12. User Result Access Flow

Recommended flow:

```text
1. User logs in.
2. User requests final result.
3. Backend verifies ownership.
4. Backend verifies result status is APPROVED or DELIVERED.
5. Backend returns final approved result.
6. Backend logs USER_VIEWED_FINAL_REPORT.
```

Important:

* User must never receive raw unapproved AI output.
* User must never access another user's result.

---

## 13. Notification Flow

Recommended MVP flow:

```text
1. Admin approves report.
2. Backend creates notification record.
3. Backend sends email if configured.
4. Backend marks notification as SENT or FAILED.
5. If successful, backend may update report status to DELIVERED.
```

If email sending fails:

* Do not remove approved report.
* Keep notification status as FAILED.
* Allow retry later.

---

## 14. Security-Critical Rules

### 14.1 Ownership Check

Every endpoint that returns user-owned data must verify ownership.

Example:

```text
current_user.id == resource.user_id
```

Admin access should be handled separately with admin role verification.

---

### 14.2 Admin Role Check

Every admin endpoint must require admin role.

Do not rely on frontend route protection.

---

### 14.3 Sensitive Logging Rule

Never log full survey answers, full AI prompts, passwords, tokens, or secrets.

---

### 14.4 Approved Result Rule

Only approved final results can be shown to normal users.

---

### 14.5 AI Provider Isolation

All GPT API calls should go through one service layer.

Do not call GPT API directly from route handlers.

---

## 15. Suggested Pydantic Schemas

Candidate schemas:

```text
UserCreate
UserLogin
UserRead
TokenResponse

SurveyRead
SurveyQuestionRead

SurveyResponseCreate
SurveyResponseRead
SurveyResponseSummary

AIReportRead
AIReportAdminRead

ReportRevisionCreate
ReportRevisionUpdate
ReportRevisionRead
ReportApprovalRequest

AuditLogRead
NotificationRead
```

Response schemas for normal users and admins should be separated when sensitive fields differ.

---

## 16. Suggested Service Layer Responsibilities

### AuthService

* Register user
* Authenticate user
* Hash password
* Verify password
* Issue token/session

### SurveyService

* Get active survey
* Validate submitted answers

### ResponseService

* Create survey response
* Get current user's responses
* Enforce ownership

### AIReportService

* Generate report
* Store AI result
* Handle AI generation failure
* Retry generation if needed

### AdminReviewService

* Get submitted responses for admin
* Review AI report
* Save revision
* Approve final result

### AuditService

* Create audit log
* Provide admin audit log list

### NotificationService

* Create notification record
* Send email
* Retry failed notification if needed

---

## 17. Implementation Order

Recommended first implementation order:

```text
1. Backend project structure
2. Environment configuration
3. PostgreSQL connection
4. SQLAlchemy base model and Alembic
5. User model
6. Auth schemas and auth service
7. Register/login APIs
8. Role-based dependency
9. Survey and survey question models
10. Seed fixed survey
11. Survey response model and submit API
12. AI report model
13. GPT API integration service
14. AI report generation after survey submission
15. Admin response/report list APIs
16. Report revision APIs
17. Report approval API
18. User final result API
19. Audit log model and service
20. Email notification
21. Tests for security-critical flows
```

Do not implement all features in one large change.

---

## 18. Minimum Test Cases

Security-critical tests:

```text
1. User can register and log in.
2. Password is stored as hash, not plain text.
3. Normal user cannot access admin endpoint.
4. User cannot access another user's survey response.
5. User cannot access unapproved AI report.
6. Admin can view submitted survey response.
7. Admin can revise AI report.
8. Admin can approve report.
9. User can view approved final report.
10. Audit log is created for admin report approval.
```

Optional tests:

```text
1. AI generation failure sets status to AI_FAILED.
2. Failed notification does not delete approved result.
3. Invalid status transition is rejected.
4. Invalid survey answers are rejected.
```

---

## 19. First Codex Task Recommendation

The first Codex task should not be implementation.

Recommended first task:

```text
Read PROJECT_OVERVIEW.md, AI_CONTEXT.md, and BACKEND_PLAN.md.
Do not modify code yet.

Analyze the current repository structure and report:

1. Current backend directory structure
2. Current frontend directory structure
3. Existing auth-related files
4. Existing survey-related files
5. Existing AI-related files
6. Existing database models or schema files
7. Security-critical gaps compared to AI_CONTEXT.md
8. Gaps compared to BACKEND_PLAN.md
9. Recommended implementation order based on the current codebase
10. Files that should be modified first
```

Only after this analysis should implementation tasks begin.

---

## 20. Backend MVP Definition of Done

The backend MVP can be considered complete when:

```text
1. User can register and log in.
2. User can submit a fixed healthcare survey.
3. Survey response is stored in PostgreSQL.
4. GPT API generates an AI report from the response.
5. Original AI result is stored.
6. Admin can view submitted response and AI result.
7. Admin can revise and approve the result.
8. User can view only the approved final result.
9. Security-critical ownership checks are enforced.
10. Admin APIs require admin role.
11. Important actions are audit logged.
12. Sensitive data is not exposed in logs or normal API responses.
```
