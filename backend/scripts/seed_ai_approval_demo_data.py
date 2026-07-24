from __future__ import annotations

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import SessionLocal
from app.models.ai_report import AIReport, AIReportGenerationStatus
from app.models.notification import Notification, NotificationChannel, NotificationStatus, NotificationType
from app.models.patient import Patient
from app.models.report_revision import ReportRevision, ReportRevisionStatus
from app.models.survey import Survey, SurveyResponse, SurveyResponseStatus
from app.models.user import User, UserRole
from app.services.auth_service import AuthService

DEMO_EMAIL_PREFIX = "ai-approval-demo"
DEMO_PASSWORD = "demo-password-123"


def build_demo_ai_result(
    *,
    name: str,
    risk_level: str,
    score: int,
    cognitive_status: str,
) -> dict[str, Any]:
    return {
        "format": "structured_care_report_v1",
        "summary": f"{name} demo care report summary.",
        "risk_level": risk_level,
        "care_needs": {
            "cognitive_status": cognitive_status,
            "score": score,
            "daily_living_support": "demo",
        },
        "recommendations": [
            "Use this demo result only for local UI verification.",
            "Do not treat this as real health or care advice.",
        ],
        "next_steps": [
            "Admin should review and approve the revised result.",
        ],
        "disclaimer": "This AI draft requires admin review before any user-facing result is shown.",
    }


def get_active_survey(db) -> Survey | None:
    return db.query(Survey).filter(Survey.is_active.is_(True)).order_by(Survey.created_at.desc()).first()


def delete_existing_demo_data(db) -> int:
    demo_users = db.query(User).filter(User.email.like(f"{DEMO_EMAIL_PREFIX}-%")).all()
    count = len(demo_users)

    for user in demo_users:
        db.delete(user)

    db.flush()
    return count


def create_demo_user(db, index: int, name: str) -> User:
    user = User(
        email=f"{DEMO_EMAIL_PREFIX}-{index}@example.com",
        name=name,
        password_hash=AuthService.hash_password(DEMO_PASSWORD),
        role=UserRole.GUARDIAN.value,
        is_active=True,
        is_verified=True,
    )
    db.add(user)
    db.flush()
    return user


def create_demo_patient(
    db,
    *,
    user: User,
    name: str,
    cognitive_status: str,
    mobility_status: str,
) -> Patient:
    patient = Patient(
        guardian_id=user.id,
        name=name,
        birth_date=datetime(1945, 1, 1, tzinfo=timezone.utc).date(),
        gender="FEMALE",
        relation="PARENT",
        cognitive_status=cognitive_status,
        mobility_status=mobility_status,
        care_status="REGISTERED",
        profile={
            "source": "seed_ai_approval_demo_data",
            "cognitiveStatus": cognitive_status,
            "mobilityType": mobility_status,
        },
    )
    db.add(patient)
    db.flush()
    return patient


def create_survey_response(
    db,
    *,
    user: User,
    patient: Patient,
    survey: Survey,
    submitted_at: datetime,
    score: int,
    cognitive_status: str,
) -> SurveyResponse:
    response = SurveyResponse(
        user_id=user.id,
        survey_id=survey.id,
        patient_id=patient.id,
        answers={
            "age_range": "75_or_older",
            "care_needed_reason": ["daily_living_support"],
            "mobility_level": "needs_some_help",
            "medication_support_needed": True,
            "preferred_contact_method": "email",
            "demo_cognitive_status": cognitive_status,
            "demo_score": score,
        },
        status=SurveyResponseStatus.SUBMITTED.value,
        submitted_at=submitted_at,
    )
    db.add(response)
    db.flush()
    return response


def create_ai_report(
    db,
    *,
    response: SurveyResponse,
    status: AIReportGenerationStatus,
    created_at: datetime,
    original_result: dict[str, Any] | None,
    error_message: str | None = None,
) -> AIReport:
    report = AIReport(
        survey_response_id=response.id,
        user_id=response.user_id,
        provider="demo",
        model_name="demo-local-model",
        prompt_version="care_report_v1",
        prompt_input_summary={
            "source": "seed_ai_approval_demo_data",
            "survey_response_id": str(response.id),
            "answer_count": len(response.answers),
        },
        original_result=original_result,
        generation_status=status.value,
        error_message=error_message,
        token_usage=None,
        generated_at=created_at if status == AIReportGenerationStatus.GENERATED else None,
        created_at=created_at,
        updated_at=created_at,
    )
    db.add(report)
    db.flush()
    return report


def create_revision(
    db,
    *,
    report: AIReport,
    status: ReportRevisionStatus,
    revised_result: dict[str, Any],
    created_at: datetime,
    revision_note: str | None = None,
) -> ReportRevision:
    approved_at = created_at + timedelta(hours=2) if status == ReportRevisionStatus.APPROVED else None
    revision = ReportRevision(
        ai_report_id=report.id,
        survey_response_id=report.survey_response_id,
        user_id=report.user_id,
        revised_result=revised_result,
        revision_note=revision_note,
        review_status=status.value,
        reviewed_by=None,
        approved_by=None,
        reviewed_at=created_at + timedelta(hours=1),
        approved_at=approved_at,
        created_at=created_at,
        updated_at=approved_at or created_at,
    )
    db.add(revision)
    db.flush()
    return revision


def create_notification_for_approved_revision(db, revision: ReportRevision, created_at: datetime) -> None:
    notification = Notification(
        user_id=revision.user_id,
        report_revision_id=revision.id,
        notification_type=NotificationType.FINAL_RESULT_READY.value,
        channel=NotificationChannel.EMAIL.value,
        status=NotificationStatus.PENDING.value,
        recipient=None,
        subject="Your care report is ready",
        message_template="final_result_ready_v1",
        provider=None,
        provider_message_id=None,
        error_message=None,
        sent_at=None,
        created_at=created_at,
        updated_at=created_at,
    )
    db.add(notification)


def main() -> int:
    db = SessionLocal()
    try:
        survey = get_active_survey(db)
        if survey is None:
            print("Active survey not found. Run scripts/seed_fixed_survey.py first.", file=sys.stderr)
            return 2

        deleted_count = delete_existing_demo_data(db)
        now = datetime.now(timezone.utc).replace(microsecond=0)

        cases = [
            {
                "name": "Demo Pending",
                "status": AIReportGenerationStatus.PENDING,
                "revision_status": None,
                "risk_level": "unknown",
                "score": 40,
                "cognitive_status": "pending",
                "patient_cognitive_status": "NORMAL",
                "patient_mobility_status": "INDEPENDENT",
            },
            {
                "name": "Demo Failed",
                "status": AIReportGenerationStatus.FAILED,
                "revision_status": None,
                "risk_level": "unknown",
                "score": 45,
                "cognitive_status": "failed",
                "patient_cognitive_status": "MILD_DEMENTIA",
                "patient_mobility_status": "WALKER",
                "error_message": "AI generation provider failed.",
            },
            {
                "name": "Demo Generated",
                "status": AIReportGenerationStatus.GENERATED,
                "revision_status": None,
                "risk_level": "medium",
                "score": 63,
                "cognitive_status": "mild cognitive concern",
                "patient_cognitive_status": "MILD_DEMENTIA",
                "patient_mobility_status": "WHEELCHAIR",
            },
            {
                "name": "Demo Draft",
                "status": AIReportGenerationStatus.GENERATED,
                "revision_status": ReportRevisionStatus.DRAFT,
                "risk_level": "medium",
                "score": 70,
                "cognitive_status": "draft review",
                "patient_cognitive_status": "MODERATE_DEMENTIA",
                "patient_mobility_status": "WHEELCHAIR",
            },
            {
                "name": "Demo Revised",
                "status": AIReportGenerationStatus.GENERATED,
                "revision_status": ReportRevisionStatus.REVISED,
                "risk_level": "high",
                "score": 91,
                "cognitive_status": "approval ready",
                "patient_cognitive_status": "SEVERE_DEMENTIA",
                "patient_mobility_status": "BEDRIDDEN",
            },
            {
                "name": "Demo Approved",
                "status": AIReportGenerationStatus.GENERATED,
                "revision_status": ReportRevisionStatus.APPROVED,
                "risk_level": "low",
                "score": 88,
                "cognitive_status": "approved demo",
                "patient_cognitive_status": "NORMAL",
                "patient_mobility_status": "INDEPENDENT",
            },
            {
                "name": "Demo Rejected",
                "status": AIReportGenerationStatus.GENERATED,
                "revision_status": ReportRevisionStatus.REJECTED,
                "risk_level": "medium",
                "score": 55,
                "cognitive_status": "rejected demo",
                "patient_cognitive_status": "MILD_DEMENTIA",
                "patient_mobility_status": "WALKER",
            },
        ]

        created_reports = 0
        created_revisions = 0
        created_notifications = 0

        for index, case in enumerate(cases, start=1):
            created_at = now - timedelta(days=index)
            user = create_demo_user(db, index, case["name"])
            patient = create_demo_patient(
                db,
                user=user,
                name=case["name"],
                cognitive_status=case["patient_cognitive_status"],
                mobility_status=case["patient_mobility_status"],
            )
            response = create_survey_response(
                db,
                user=user,
                patient=patient,
                survey=survey,
                submitted_at=created_at - timedelta(hours=1),
                score=case["score"],
                cognitive_status=case["cognitive_status"],
            )
            result = (
                build_demo_ai_result(
                    name=case["name"],
                    risk_level=case["risk_level"],
                    score=case["score"],
                    cognitive_status=case["cognitive_status"],
                )
                if case["status"] == AIReportGenerationStatus.GENERATED
                else None
            )
            report = create_ai_report(
                db,
                response=response,
                status=case["status"],
                created_at=created_at,
                original_result=result,
                error_message=case.get("error_message"),
            )
            created_reports += 1

            revision_status = case["revision_status"]
            if revision_status is not None:
                revision_result = dict(result or {})
                revision_result["summary"] = f"{case['name']} admin revised demo summary."
                revision = create_revision(
                    db,
                    report=report,
                    status=revision_status,
                    revised_result=revision_result,
                    created_at=created_at + timedelta(minutes=30),
                    revision_note="Demo revision note. Not real health data.",
                )
                created_revisions += 1

                if revision_status == ReportRevisionStatus.APPROVED:
                    create_notification_for_approved_revision(
                        db,
                        revision,
                        created_at=created_at + timedelta(hours=3),
                    )
                    created_notifications += 1

        db.commit()
        print(f"Existing demo users removed: {deleted_count}")
        print(f"Demo AI reports created: {created_reports}")
        print(f"Demo report revisions created: {created_revisions}")
        print(f"Demo notifications created: {created_notifications}")
        return 0
    except Exception as exc:
        db.rollback()
        print(f"Failed to seed AI approval demo data: {exc}", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
