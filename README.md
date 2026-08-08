# KSCP
한국IT직업전문학교-SIERRA 산학협력프로젝트

-------------------------------------------------------------
[Branch 구조]

1. main
-최종 안정본만 들어감.
-발표 직전이나 데모 가능한 상태만 유지.

2. develop
-통합 개발 브랜치.
-각자 작업한 기능을 먼저 여기로 모음.

3. feat/...
-개인 작업 브랜치.
-각자 자기 기능 끝나면 develop 으로 PR

-------------------------------------------------------------
[develop Branch 구조]

frontend/ : Next.js TypeScript 프론트엔드

backend/  : FastAPI 백엔드

ai/       : GPT API, AI 분석 로직, 프롬프트, 모델 관련 코드

db/       : PostgreSQL ERD, SQL, 마이그레이션

docs/     : API 명세, 화면 흐름, 회의록, 기능 정의

.github/  : PR 템플릿, 이슈 템플릿

-------------------------------------------------------------
[작업방법]

develop에서 새 브랜치 생성

→ feat/기능명에서 작업

→ GitHub에 push

→ Pull Request 생성

→ develop으로 merge

→ 발표/배포 시점에 develop을 main으로 merge

```
KSCP
├─ AGENTS.md
├─ AI_CONTEXT.md
├─ backend
│  ├─ alembic
│  │  ├─ env.py
│  │  ├─ script.py.mako
│  │  └─ versions
│  │     ├─ 03b4c91cf9d6_create_ai_reports_table.py
│  │     ├─ 11a8b446b0dc_create_notifications_table.py
│  │     ├─ 120b2067b2fb_require_caregiver_assignment_period.py
│  │     ├─ 120d4c70e66d_update_user_roles.py
│  │     ├─ 246e8987d51e_create_invoices_table.py
│  │     ├─ 2f9a0c1d7e8b_create_patients_table.py
│  │     ├─ 35c239d0a211_add_caregiver_care_records.py
│  │     ├─ 3c1d2e4f5a6b_add_name_to_users.py
│  │     ├─ 496ae7260815_merge_multiple_heads.py
│  │     ├─ 4d2e3f4a5b6c_add_profile_fields_to_users.py
│  │     ├─ 57b91537b676_link_ai_requests_to_reports.py
│  │     ├─ 62ba5dcaf748_add_patient_id_to_survey_responses.py
│  │     ├─ 749fe8a25bd4_add_ai_requests_table.py
│  │     ├─ 865f50213aa7_create_audit_logs_table.py
│  │     ├─ 8ffdcaa424ad_add_caregiver_match_requests.py
│  │     ├─ 96f300ac4bbe_add_assignment_date_fields.py
│  │     ├─ b1d91e2b2e45_create_users_table.py
│  │     ├─ ba8718077242_create_report_revisions_table.py
│  │     ├─ be75927bba94_allow_user_requested_ai_report_audit_.py
│  │     ├─ c073e0510903_add_rejected_caregiver_assignment_status.py
│  │     ├─ cd07dfe0156f_add_schedule_checklist_to_care_records.py
│  │     ├─ d2792b1d3460_create_survey_tables.py
│  │     ├─ d8d9e282130c_link_caregiver_assignment_to_approved_.py
│  │     ├─ daa8f4b8efcb_allow_admin_deleted_ai_request_audit_.py
│  │     ├─ e6a4c2d91f30_remove_legacy_user_role.py
│  │     ├─ eb7454582ffd_add_patient_status_fields.py
│  │     ├─ ef0b91d63dd7_create_caregiver_assignment_tables.py
│  │     └─ fa968e051310_enforce_unique_survey_response_per_.py
│  ├─ alembic.ini
│  ├─ app
│  │  ├─ api
│  │  │  ├─ deps.py
│  │  │  └─ endpoints
│  │  │     ├─ admin_ai_approvals.py
│  │  │     ├─ admin_ai_reports.py
│  │  │     ├─ admin_audit_logs.py
│  │  │     ├─ admin_caregivers.py
│  │  │     ├─ admin_invoices.py
│  │  │     ├─ admin_notifications.py
│  │  │     ├─ admin_patients.py
│  │  │     ├─ admin_report_revisions.py
│  │  │     ├─ admin_revenue.py
│  │  │     ├─ admin_survey_responses.py
│  │  │     ├─ admin_users.py
│  │  │     ├─ ai_requests.py
│  │  │     ├─ auth.py
│  │  │     ├─ caregivers.py
│  │  │     ├─ caregiver_care_records.py
│  │  │     ├─ caregiver_match_requests.py
│  │  │     ├─ patients.py
│  │  │     ├─ results.py
│  │  │     ├─ surveys.py
│  │  │     ├─ survey_responses.py
│  │  │     └─ users.py
│  │  ├─ core
│  │  │  ├─ ai.py
│  │  │  ├─ config.py
│  │  │  ├─ rate_limit.py
│  │  │  ├─ security.py
│  │  │  └─ service_time.py
│  │  ├─ db
│  │  │  ├─ base.py
│  │  │  ├─ base_class.py
│  │  │  └─ session.py
│  │  ├─ main.py
│  │  ├─ models
│  │  │  ├─ ai_report.py
│  │  │  ├─ ai_request.py
│  │  │  ├─ audit_log.py
│  │  │  ├─ caregiver.py
│  │  │  ├─ caregiver_assignment.py
│  │  │  ├─ caregiver_match_request.py
│  │  │  ├─ care_record.py
│  │  │  ├─ invoice.py
│  │  │  ├─ notification.py
│  │  │  ├─ patient.py
│  │  │  ├─ report_revision.py
│  │  │  ├─ survey.py
│  │  │  ├─ user.py
│  │  │  └─ __init__.py
│  │  ├─ schemas
│  │  │  ├─ ai_report.py
│  │  │  ├─ ai_request.py
│  │  │  ├─ audit_log.py
│  │  │  ├─ auth.py
│  │  │  ├─ caregiver.py
│  │  │  ├─ caregiver_match_request.py
│  │  │  ├─ care_record.py
│  │  │  ├─ invoice.py
│  │  │  ├─ notification.py
│  │  │  ├─ patient.py
│  │  │  ├─ report_revision.py
│  │  │  ├─ result.py
│  │  │  ├─ revenue.py
│  │  │  ├─ survey.py
│  │  │  └─ user.py
│  │  ├─ services
│  │  │  ├─ admin_patient_service.py
│  │  │  ├─ admin_user_service.py
│  │  │  ├─ ai_approval_service.py
│  │  │  ├─ ai_provider.py
│  │  │  ├─ ai_provider_factory.py
│  │  │  ├─ ai_report_service.py
│  │  │  ├─ ai_request_builder.py
│  │  │  ├─ audit_service.py
│  │  │  ├─ auth_service.py
│  │  │  ├─ caregiver_service.py
│  │  │  ├─ care_record_service.py
│  │  │  ├─ email_provider.py
│  │  │  ├─ email_provider_factory.py
│  │  │  ├─ fake_ai_provider.py
│  │  │  ├─ invoice_service.py
│  │  │  ├─ notification_service.py
│  │  │  ├─ openai_provider.py
│  │  │  ├─ openai_provider.txt
│  │  │  ├─ prompt_builder.py
│  │  │  ├─ report_revision_service.py
│  │  │  ├─ result_service.py
│  │  │  ├─ revenue_service.py
│  │  │  ├─ survey_service.py
│  │  │  └─ __init__.py
│  │  └─ utils
│  │     ├─ crypto.py
│  │     └─ privacy.py
│  ├─ GENERATED_ARTIFACTS.md
│  ├─ requirements.txt
│  ├─ reset_db.py
│  ├─ scripts
│  │  ├─ create_admin.py
│  │  ├─ seed_ai_approval_demo_data.py
│  │  ├─ seed_billing_demo_data.py
│  │  ├─ seed_caregiver_demo_data.py
│  │  ├─ seed_dev.py
│  │  ├─ seed_dev_survey.py
│  │  ├─ seed_fixed_survey.py
│  │  ├─ seed_patients_demo.py
│  │  └─ __init__.py
│  └─ tests
│     ├─ test_admin_ai_approvals.py
│     ├─ test_admin_ai_reports.py
│     ├─ test_admin_ai_request_approval.py
│     ├─ test_admin_audit_logs.py
│     ├─ test_admin_caregivers.py
│     ├─ test_admin_invoices.py
│     ├─ test_admin_notifications.py
│     ├─ test_admin_patients.py
│     ├─ test_admin_report_revisions.py
│     ├─ test_admin_revenue.py
│     ├─ test_admin_survey_responses.py
│     ├─ test_admin_users.py
│     ├─ test_ai_care_schedule_e2e.py
│     ├─ test_ai_provider_factory.py
│     ├─ test_ai_report_contract.py
│     ├─ test_ai_report_service.py
│     ├─ test_ai_requests.py
│     ├─ test_ai_request_builder.py
│     ├─ test_audit_service.py
│     ├─ test_auth_audit_events.py
│     ├─ test_auth_service.py
│     ├─ test_caregivers.py
│     ├─ test_caregiver_assignment_e2e.py
│     ├─ test_caregiver_assignment_schedule.py
│     ├─ test_caregiver_assignment_schedule_conflicts.py
│     ├─ test_caregiver_care_records.py
│     ├─ test_caregiver_match_requests.py
│     ├─ test_caregiver_match_request_responses.py
│     ├─ test_caregiver_received_match_requests.py
│     ├─ test_email_provider_factory.py
│     ├─ test_guardian_caregiver_assignment_cancellation.py
│     ├─ test_mvp_happy_path.py
│     ├─ test_notification_service.py
│     ├─ test_openai_provider.py
│     ├─ test_patient_survey_compensation.py
│     ├─ test_surveys.py
│     ├─ test_survey_response_validation.py
│     └─ test_user_results.py
├─ BACKEND_PLAN.md
├─ docker-compose.yml
├─ docs
│  ├─ backend-api-flow.md
│  ├─ backend-db-schema.md
│  ├─ backend-demo-runbook.md
│  ├─ backend-handoff-checklist.md
│  ├─ backend-pr-summary.md
│  ├─ care-schedule-deferred-design.md
│  ├─ env-setup.md
│  ├─ frontend-integration-contract.md
│  ├─ integration-follow-up-decisions.md
│  └─ security-policy.md
├─ frontend
│  ├─ eslint.config.mjs
│  ├─ next-env.d.ts
│  ├─ next.config.ts
│  ├─ package-lock.json
│  ├─ package.json
│  ├─ postcss.config.mjs
│  ├─ public
│  │  ├─ file.svg
│  │  ├─ globe.svg
│  │  ├─ next.svg
│  │  ├─ vercel.svg
│  │  └─ window.svg
│  ├─ README.md
│  ├─ src
│  │  ├─ app
│  │  │  ├─ api
│  │  │  │  └─ [...path]
│  │  │  │     └─ route.ts
│  │  │  ├─ caregiver
│  │  │  │  ├─ care-plans
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ care-records
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ checklist
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ layout.tsx
│  │  │  │  ├─ messages
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ page.tsx
│  │  │  │  ├─ patients
│  │  │  │  │  ├─ page.tsx
│  │  │  │  │  └─ [patientId]
│  │  │  │  │     └─ page.tsx
│  │  │  │  ├─ profile
│  │  │  │  │  ├─ edit
│  │  │  │  │  │  └─ page.tsx
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ requests
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ schedule
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ _components
│  │  │  │  │  └─ CaregiverShell.tsx
│  │  │  │  ├─ _data
│  │  │  │  │  └─ caregiverDashboard.ts
│  │  │  │  └─ _lib
│  │  │  │     ├─ caregiverApi.ts
│  │  │  │     └─ checklist.ts
│  │  │  ├─ coordinator
│  │  │  │  ├─ layout.tsx
│  │  │  │  ├─ page.tsx
│  │  │  │  ├─ profile
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ requests
│  │  │  │  │  └─ page.tsx
│  │  │  │  └─ _data
│  │  │  │     └─ dashboardMockData.ts
│  │  │  ├─ dashboard
│  │  │  │  ├─ ai-approvals
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ ai-schedule
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ assignments
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ audit
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ billing
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ care-records
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ caregiver-matching
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ checklists
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ layout.tsx
│  │  │  │  ├─ messages
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ page.tsx
│  │  │  │  ├─ patients
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ profile
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ revenue
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ schedules
│  │  │  │  │  └─ page.tsx
│  │  │  │  └─ users
│  │  │  │     └─ page.tsx
│  │  │  ├─ globals.css
│  │  │  ├─ guardian
│  │  │  │  ├─ ai-schedule
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ alerts
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ billing
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ caregiver-matching
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ caregivers
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ health-test
│  │  │  │  │  ├─ clock
│  │  │  │  │  │  ├─ page.tsx
│  │  │  │  │  │  └─ _components
│  │  │  │  │  │     └─ ClockDrawingTestClient.tsx
│  │  │  │  │  ├─ corsi
│  │  │  │  │  │  ├─ page.tsx
│  │  │  │  │  │  └─ _components
│  │  │  │  │  │     └─ CorsiTestClient.tsx
│  │  │  │  │  ├─ go-no-go
│  │  │  │  │  │  ├─ page.tsx
│  │  │  │  │  │  └─ _components
│  │  │  │  │  │     └─ GoNoGoTestClient.tsx
│  │  │  │  │  ├─ maze
│  │  │  │  │  │  ├─ page.tsx
│  │  │  │  │  │  └─ _components
│  │  │  │  │  │     └─ MazeTestClient.tsx
│  │  │  │  │  ├─ page.tsx
│  │  │  │  │  ├─ shape-copy
│  │  │  │  │  │  ├─ page.tsx
│  │  │  │  │  │  └─ _components
│  │  │  │  │  │     └─ ShapeCopyTestClient.tsx
│  │  │  │  │  └─ trail-making
│  │  │  │  │     ├─ page.tsx
│  │  │  │  │     └─ _components
│  │  │  │  │        └─ TrailMakingTestClient.tsx
│  │  │  │  ├─ layout.tsx
│  │  │  │  ├─ messages
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ page.tsx
│  │  │  │  ├─ patients
│  │  │  │  │  ├─ new
│  │  │  │  │  │  └─ page.tsx
│  │  │  │  │  ├─ page.tsx
│  │  │  │  │  └─ [patientId]
│  │  │  │  │     ├─ edit
│  │  │  │  │     │  └─ page.tsx
│  │  │  │  │     └─ page.tsx
│  │  │  │  ├─ profile
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ settings
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ surveys
│  │  │  │  │  └─ page.tsx
│  │  │  │  ├─ _components
│  │  │  │  │  └─ GuardianShell.tsx
│  │  │  │  ├─ _data
│  │  │  │  │  └─ mock.ts
│  │  │  │  └─ _lib
│  │  │  │     ├─ guardianNotifications.ts
│  │  │  │     └─ seniorCare.ts
│  │  │  ├─ intro
│  │  │  │  └─ page.tsx
│  │  │  ├─ layout.tsx
│  │  │  ├─ page.tsx
│  │  │  └─ register
│  │  │     └─ page.tsx
│  │  ├─ components
│  │  │  ├─ auth
│  │  │  │  ├─ AccessCodeCard.tsx
│  │  │  │  └─ LoginCard.tsx
│  │  │  ├─ caregiver
│  │  │  │  └─ CaregiverMatchingPage.tsx
│  │  │  ├─ dashboard
│  │  │  │  ├─ PatientCard.tsx
│  │  │  │  ├─ QuickActionCard.tsx
│  │  │  │  └─ StatCard.tsx
│  │  │  ├─ icons
│  │  │  │  └─ AppIcon.tsx
│  │  │  └─ layout
│  │  │     ├─ CoordinatorSidebar.tsx
│  │  │     ├─ PatientCard.tsx
│  │  │     └─ Sidebar.tsx
│  │  └─ lib
│  │     ├─ apiClient.ts
│  │     └─ auth.ts
│  └─ tsconfig.json
├─ PROJECT_OVERVIEW.md
└─ README.md

```