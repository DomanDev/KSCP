import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.endpoints import admin_ai_reports, auth, survey_responses, surveys, users
from app.core.rate_limit import limiter

ENV = os.getenv("ENVIRONMENT", "prod")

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

origins_str = os.getenv("ALLOWED_ORIGINS", "")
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


@app.get("/", tags=["Health Check"])
def health_check():
    return {"status": "ok"}
