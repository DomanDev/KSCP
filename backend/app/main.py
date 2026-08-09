import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from app.core.config import settings

from app.api.endpoints import (
    ai_requests,
    admin_ai_approvals,
    admin_ai_reports,
    admin_audit_logs,
    admin_caregivers,
    admin_dashboard,
    admin_notifications,
    admin_operational_events,
    admin_patients,
    admin_report_revisions,
    admin_survey_responses,
    admin_users,
    auth,
    caregiver_match_requests,
    caregivers,
    guardian_billing,
    patient_registration_drafts,
    patients,
    results,
    survey_responses,
    surveys,
    users,
    caregiver_care_records,
    in_app_notifications,
)

from app.core.rate_limit import limiter

ENV = settings.environment

app = FastAPI(
    title="Vitahealth API",
    description="Healthcare survey AI report MVP backend API",
    version="1.2",
    docs_url="/docs" if ENV == "dev" else None,
    redoc_url="/redoc" if ENV == "dev" else None,
    openapi_url="/openapi.json" if ENV == "dev" else None,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

origins_str = settings.allowed_origins
ALLOWED_ORIGINS = [origin.strip() for origin in origins_str.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(
    caregiver_care_records.router,
    prefix="/api/caregivers/care-records",
    tags=["Caregiver Care Records"],
)

app.include_router(
    in_app_notifications.router,
    prefix=(
        "/api/in-app-notifications"
    ),
    tags=[
        "In-App Notifications"
    ],
)

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(patients.router, prefix="/api/patients", tags=["Patients"])
app.include_router(patient_registration_drafts.router, prefix="/api/patient-registration-drafts", tags=["Patient Registration Drafts"])
app.include_router(caregivers.router, prefix="/api/caregivers", tags=["Caregivers"])
app.include_router(surveys.router, prefix="/api/surveys", tags=["Surveys"])
app.include_router(
    survey_responses.router,
    prefix="/api/survey-responses",
    tags=["Survey Responses"],
)
app.include_router(
    ai_requests.router,
    prefix="/api/ai-requests",
    tags=["AI Requests"],
)
app.include_router(
    admin_ai_reports.router,
    prefix="/api/admin/ai-reports",
    tags=["Admin AI Reports"],
)
app.include_router(
    admin_ai_approvals.router,
    prefix="/api/admin/ai-approvals",
    tags=["Admin AI Approvals"],
)
app.include_router(
    admin_report_revisions.router,
    prefix="/api/admin",
    tags=["Admin Report Revisions"],
)
app.include_router(
    admin_audit_logs.router,
    prefix="/api/admin/audit-logs",
    tags=["Admin Audit Logs"],
)
app.include_router(
    admin_operational_events.router,
    prefix="/api/admin/operational-events",
    tags=["Admin Operational Events"],
)
app.include_router(
    admin_survey_responses.router,
    prefix="/api/admin/survey-responses",
    tags=["Admin Survey Responses"],
)
app.include_router(
    admin_patients.router,
    prefix="/api/admin/patients",
    tags=["Admin Patients"],
)
app.include_router(
    admin_caregivers.router,
    prefix="/api/admin",
    tags=["Admin Caregivers"],
)
app.include_router(
    admin_notifications.router,
    prefix="/api/admin/notifications",
    tags=["Admin Notifications"],
)
app.include_router(
    admin_users.router,
    prefix="/api/admin/users",
    tags=["Admin Users"],
)
app.include_router(
    admin_dashboard.router,
    prefix="/api/admin/dashboard",
    tags=["Admin Dashboard"],
)
app.include_router(results.router, prefix="/api/results", tags=["Results"])
app.include_router(
    caregiver_match_requests.router,
    prefix="/api/caregiver-match-requests",
    tags=["Caregiver Match Requests"],
)
app.include_router(
    guardian_billing.router,
    prefix="/api/guardian/billing",
    tags=["Guardian Billing"],
)

@app.get("/", tags=["Health Check"])
def health_check():
    return {"status": "ok"}
