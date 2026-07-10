import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from app.core.config import settings

from app.api.endpoints import (
    admin_ai_reports,
    admin_audit_logs,
    admin_notifications,
    admin_report_revisions,
    auth,
    caregiver_match_requests,
    patients,
    results,
    survey_responses,
    surveys,
    users,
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

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(patients.router, prefix="/api/patients", tags=["Patients"])
app.include_router(surveys.router, prefix="/api/surveys", tags=["Surveys"])
app.include_router(
    survey_responses.router,
    prefix="/api/survey-responses",
    tags=["Survey Responses"],
)
app.include_router(
    admin_ai_reports.router,
    prefix="/api/admin/ai-reports",
    tags=["Admin AI Reports"],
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
    admin_notifications.router,
    prefix="/api/admin/notifications",
    tags=["Admin Notifications"],
)
app.include_router(results.router, prefix="/api/results", tags=["Results"])
app.include_router(
    caregiver_match_requests.router,
    prefix="/api/caregiver-match-requests",
    tags=["Caregiver Match Requests"],
)

@app.get("/", tags=["Health Check"])
def health_check():
    return {"status": "ok"}
