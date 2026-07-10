# AI_CONTEXT.md

## 1. Purpose of This Document

This document provides development context and working rules for AI coding assistants such as Codex.

Before analyzing, modifying, or generating code, always read this file together with `PROJECT_OVERVIEW.md`.

The project is a healthcare survey-based AI report platform MVP. Because the system may handle healthcare-related survey data, all backend and frontend work must consider security, privacy, maintainability, and traceability from the beginning.

---

## 2. Project Identity

This project is an MVP for localizing a U.S.-based healthcare service model into the Korean market.

The core workflow is:

```text
User Registration
→ Survey Completion
→ Survey Data Storage
→ AI Report Generation
→ Administrator Review / QA
→ Administrator Revision and Approval
→ Result Notification
→ User Login and Final Result Access
```

The platform should not be treated as a simple survey application. It should be treated as a healthcare-related data handling system.

---

## 3. Primary Development Priorities

When making technical decisions, follow this priority order:

1. Security
2. Data privacy
3. Correctness
4. Maintainability
5. Traceability
6. Simplicity
7. Performance

Do not optimize for performance before security and correctness are satisfied.

---

## 4. Technical Stack

### Frontend

* Next.js
* TypeScript

### Backend

* Python
* FastAPI

### Database

* PostgreSQL

### Optional Cache / Queue

* Redis

### AI Integration

* GPT API for MVP
* Future possibility of Snowflake-based AI/data pipeline

The AI generation logic must be designed so that GPT API can be replaced later with another provider or Snowflake-related process.

---

## 5. MVP Scope

The first MVP should focus on the following features:

1. Email/password-based user registration and login
2. Basic role separation between normal users and administrators
3. Fixed healthcare-related survey
4. Survey response storage
5. GPT API-based AI report generation
6. Administrator review of submitted survey and generated report
7. Administrator modification of AI-generated report
8. Administrator approval of final result
9. User access to approved final result
10. Basic audit logging for sensitive actions

The MVP should not prioritize the following unless the core workflow is already stable:

* Multiple social login providers
* SMS or KakaoTalk notification
* Full Snowflake integration
* Real-time AI model retraining
* Complex dynamic survey builder
* Payment system
* Mobile app
* Advanced multi-level admin hierarchy

---

## 6. Security Principles

This project may handle sensitive healthcare-related data. Apply the following principles consistently.

### 6.1 Least Privilege

Users and administrators should have only the minimum permissions required.

* Normal users can access only their own survey responses and final approved reports.
* Normal users must not access another user's data.
* Administrators can access survey responses and AI reports only through authenticated admin APIs.
* Admin-only endpoints must not be exposed to normal users.

### 6.2 No Sensitive Data in Logs

Never log sensitive user data or healthcare-related survey content.

Do not log:

* Passwords
* Access tokens
* Refresh tokens
* API keys
* Full survey answers
* Health-related details
* Personally identifiable information unless explicitly masked

Use masked or summarized values when logs are necessary.

### 6.3 Explicit Authorization

Do not rely only on frontend visibility for security.

Every protected backend endpoint must enforce authorization server-side.

Examples:

* User result access must verify ownership.
* Admin review endpoints must verify admin role.
* Report approval must verify admin role.
* Survey response access must verify either owner or authorized admin.

### 6.4 Secure Password Handling

Passwords must never be stored in plain text.

Use secure password hashing such as bcrypt or Argon2.

Password hashes must not be returned in API responses.

### 6.5 Secret Management

Secrets must be loaded from environment variables.

Do not hardcode:

* Database passwords
* JWT secrets
* GPT API keys
* SMTP credentials
* Redis passwords
* Any production secret

`.env` files must not be committed to public repositories.

### 6.6 Input Validation

All request bodies, path parameters, and query parameters must be validated.

Use Pydantic schemas in FastAPI.

Reject invalid data early.

### 6.7 SQL Injection Prevention

Use ORM or parameterized queries.

Never build SQL queries by directly concatenating user input.

### 6.8 Safe Error Handling

Do not expose internal stack traces, database errors, API keys, or infrastructure details to clients.

Client-facing errors should be clear but not reveal sensitive implementation details.

### 6.9 AI Output Safety

AI-generated results must not be shown directly to users before administrator approval.

The system must distinguish between:

* Original AI-generated report
* Administrator-revised report
* Final approved report

Users should only access final approved reports.

---

## 7. Privacy Principles

### 7.1 Data Minimization

Collect only the information required for the MVP workflow.

Avoid collecting unnecessary personally identifiable information or medical details.

### 7.2 Separation of Original and Revised Data

Store the original AI result and administrator-revised result separately.

This is required for traceability and future learning data construction.

### 7.3 Future Learning Data

For the MVP, "AI learning" means storing administrator-revised data in a form that can later be used for model improvement, prompt improvement, or Snowflake-based training.

Do not implement automatic real-time model retraining unless explicitly required later.

### 7.4 User Result Visibility

Users must only see results that have been approved by an administrator.

Unreviewed AI output must remain internal.

---

## 8. Audit Logging Rules

Important actions should be recorded in an audit log.

Audit logs should include:

* Actor ID
* Actor role
* Action type
* Target resource type
* Target resource ID
* Timestamp
* Request metadata if appropriate
* Result status

Audit logs should not include full sensitive content.

Recommended audit events:

```text
USER_REGISTERED
USER_LOGGED_IN
SURVEY_SUBMITTED
AI_REPORT_GENERATED
ADMIN_VIEWED_SURVEY_RESPONSE
ADMIN_VIEWED_AI_REPORT
ADMIN_REVISED_REPORT
ADMIN_APPROVED_REPORT
USER_VIEWED_FINAL_REPORT
NOTIFICATION_SENT
```

Audit logging is especially important for administrator actions involving user survey data or AI reports.

---

## 9. Recommended Backend Architecture

Use a modular backend structure.

Suggested FastAPI module separation:

```text
app/
  main.py
  core/
    config.py
    security.py
    logging.py
  db/
    session.py
    base.py
  models/
    user.py
    survey.py
    survey_response.py
    ai_report.py
    audit_log.py
  schemas/
    auth.py
    user.py
    survey.py
    survey_response.py
    ai_report.py
    admin.py
  api/
    routes/
      auth.py
      users.py
      surveys.py
      responses.py
      ai_reports.py
      admin.py
  services/
    auth_service.py
    survey_service.py
    ai_service.py
    report_service.py
    notification_service.py
    audit_service.py
  repositories/
    user_repository.py
    survey_repository.py
    response_repository.py
    report_repository.py
```

The exact structure may change depending on the existing project, but security-critical logic should remain centralized.

---

## 10. Backend Design Rules

### 10.1 Keep Business Logic Out of Route Handlers

FastAPI route handlers should remain thin.

Prefer this structure:

```text
Route → Service → Repository → Database
```

Route handlers should mainly handle:

* Request validation
* Dependency injection
* Calling service functions
* Returning responses

Business logic should be placed in service modules.

### 10.2 Centralize Authentication and Authorization

Authentication and role checks should be implemented as reusable dependencies or middleware.

Avoid duplicating role-checking logic in every endpoint.

### 10.3 Use Explicit Status Transitions

Survey responses and AI reports should have clear statuses.

Recommended report status flow:

```text
SUBMITTED
AI_GENERATING
AI_GENERATED
UNDER_REVIEW
REVISED
APPROVED
DELIVERED
```

Do not allow invalid state transitions.

Examples:

* A report cannot be approved before AI generation is completed.
* A user cannot view a report before it is approved.
* A delivered report should not be silently modified without creating a revision record.

### 10.4 Preserve Revision History

When an administrator modifies an AI-generated report, preserve the original AI output.

Do not overwrite the original AI result.

Recommended data separation:

```text
original_ai_result
revised_result
final_approved_result
revision_notes
reviewed_by
approved_by
reviewed_at
approved_at
```

### 10.5 Keep AI Provider Replaceable

Do not scatter direct GPT API calls throughout the codebase.

Use an AI service abstraction.

Example:

```text
ReportGenerationService
  → AIProvider interface
      → GPTProvider
      → FutureSnowflakeProvider
```

For the MVP, GPT API can be the only actual implementation, but the structure should allow future replacement.

---

## 11. Frontend Development Rules

### 11.1 Type Safety

Use TypeScript types for API request and response structures where possible.

### 11.2 Separate User and Admin Pages

Normal user pages and admin pages should be clearly separated.

Example:

```text
/app
  /login
  /signup
  /survey
  /results
  /admin
    /dashboard
    /responses
    /reports
```

### 11.3 Do Not Trust Frontend Authorization

Frontend route guards are for user experience only.

Backend APIs must always enforce authorization independently.

### 11.4 Avoid Displaying Unapproved Results

The frontend must not display AI-generated reports to users unless the backend confirms the report is approved.

---

## 12. API Design Rules

### 12.1 Recommended API Groups

Suggested API groups:

```text
/auth
/users
/surveys
/responses
/ai-reports
/admin
/notifications
```

### 12.2 Response Safety

API responses must not include:

* Password hashes
* Tokens unless intentionally issued
* Internal error details
* Other users' private data
* Unapproved AI results to normal users

### 12.3 Pagination

Admin list endpoints should use pagination.

Examples:

* Submitted survey list
* AI report list
* Audit log list

### 12.4 Ownership Checks

Any endpoint with a resource ID must verify that the current user has permission to access that resource.

---

## 13. Database Design Guidelines

Recommended core tables:

```text
users
surveys
survey_questions
survey_responses
ai_reports
report_revisions
audit_logs
notifications
```

### 13.1 JSONB Usage

PostgreSQL JSONB can be used for flexible survey answers and AI report structures.

Use JSONB carefully:

* Good for flexible survey answers
* Good for structured AI output
* Avoid storing everything in JSONB if relational fields are needed for filtering or permissions

### 13.2 Timestamps

Important tables should include:

```text
created_at
updated_at
```

Sensitive workflow tables may also include:

```text
submitted_at
generated_at
reviewed_at
approved_at
delivered_at
```

### 13.3 Soft Delete

Consider soft delete for user-generated or healthcare-related data if deletion tracking is required.

Do not implement hard delete for sensitive workflow records unless explicitly required.

---

## 14. AI Integration Rules

### 14.1 Prompt Input

When preparing prompts, avoid including unnecessary personal identifiers.

If possible, send only survey content required for report generation.

### 14.2 Store AI Metadata

Store useful AI generation metadata:

* Provider
* Model name
* Prompt version
* Generation status
* Created timestamp
* Error message if generation failed
* Token usage if available

### 14.3 Handle AI Failures

AI generation can fail.

The backend should handle:

* API timeout
* API error
* Invalid AI response
* Empty result
* Retry possibility if appropriate

Do not assume AI generation always succeeds.

### 14.4 AI Result Structure

Prefer structured output over free-form text where possible.

Example:

```json
{
  "summary": "...",
  "risk_level": "low | medium | high",
  "recommendations": ["...", "..."],
  "care_suggestions": ["...", "..."]
}
```

---

## 15. Redis Usage Guidelines

Redis is optional for the first MVP.

Use Redis only when it clearly helps.

Potential Redis use cases:

* Background job queue for AI report generation
* Email notification queue
* Rate limiting
* Refresh token or session storage

Do not introduce Redis complexity before the core workflow is stable.

---

## 16. Testing Guidelines

Security-sensitive features should have tests.

Recommended test targets:

* User cannot access another user's survey response
* User cannot access unapproved AI report
* Admin can review AI report
* Admin can approve report
* Non-admin cannot access admin APIs
* Passwords are hashed
* Invalid survey input is rejected
* Report status transitions are enforced

When changing security-related code, add or update tests.

---

## 17. Codex Working Rules

When working on this project, follow these rules.

### 17.1 Before Making Changes

Before modifying code:

1. Read `PROJECT_OVERVIEW.md`
2. Read `AI_CONTEXT.md`
3. Inspect relevant files
4. Summarize the current structure
5. Explain the planned change
6. Identify files that will be modified

Do not start large modifications without a plan.

### 17.2 Prefer Small, Focused Changes

Avoid broad rewrites.

Prefer small changes grouped by feature.

Good examples:

```text
Implement auth only
Add survey submission only
Add admin review API only
Add audit logging for report approval only
```

Bad examples:

```text
Rewrite the entire backend
Refactor all routes and models at once
Implement every MVP feature in one change
```

### 17.3 Do Not Over-Engineer

This is an MVP.

Avoid unnecessary complexity such as:

* Microservices
* Premature event-driven architecture
* Complex role hierarchy
* Full custom workflow engine
* Full AI training pipeline
* Unneeded abstraction layers

Use clean, simple, maintainable architecture.

### 17.4 Protect Existing Functionality

If modifying existing code:

* Preserve working behavior unless the change explicitly requires modification
* Avoid breaking existing API contracts without noting it
* Mention migration impact if database schema changes
* Update tests if existing behavior changes

### 17.5 Explain Security Impact

For security-related changes, include:

* What risk is being addressed
* What code was changed
* What new limitation or behavior was introduced
* What still remains out of scope

### 17.6 Do Not Invent Requirements

If a requirement is unclear, do not silently invent a complex solution.

Use the MVP assumptions from this document.

When needed, choose the simpler and safer option.

---

## 18. Recommended First Development Order

Recommended implementation order:

```text
1. Project structure cleanup
2. Environment configuration
3. Database connection
4. User model
5. Auth system
6. Role-based authorization
7. Fixed survey model
8. Survey response submission
9. GPT API report generation
10. AI report storage
11. Admin report review
12. Admin report revision
13. Report approval
14. User final result access
15. Audit logging
16. Email notification
17. Optional PDF download
```

Do not implement advanced features before the core workflow is functional.

---

## 19. Key Assumptions

The following assumptions are used for the MVP:

* The survey is fixed, not dynamically built by administrators.
* Email/password login is implemented first.
* Social login is optional and lower priority.
* GPT API is used for initial AI report generation.
* Snowflake integration is future work.
* Real-time AI retraining is not implemented in the MVP.
* Administrator-revised reports are stored as future learning data.
* Email notification is preferred over SMS or KakaoTalk for MVP.
* Users can only access administrator-approved results.
* Admin actions involving survey responses and reports should be audit logged.

---

## 20. Final Reminder

This system handles healthcare-related survey data.

When uncertain, choose the option that is:

```text
More secure
More explicit
More traceable
Less likely to expose sensitive data
Easier to maintain
```

Do not sacrifice security and traceability for speed unless the tradeoff is explicitly discussed.
