from datetime import date
from uuid import UUID

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.ai_report import AIReport
from app.models.ai_request import AIRequest
from app.models.caregiver import Caregiver
from app.models.caregiver_assignment import CaregiverAssignment
from app.models.patient import Patient
from app.models.report_revision import ReportRevision
from app.models.survey import SurveyResponse
from app.models.user import User
from app.schemas.patient import (
    AdminPatientAssignmentSummary,
    AdminPatientDetail,
    AdminPatientSummary,
    AdminPatientWorkflowSummary,
)
from app.services.caregiver_service import CaregiverService


class AdminPatientService:
    @staticmethod
    def list_patients(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        search: str | None = None,
        gender: str | None = None,
        cognitive_status: str | None = None,
        mobility_status: str | None = None,
        care_status: str | None = None,
    ) -> list[AdminPatientSummary]:
        query = db.query(Patient, User).join(User, Patient.guardian_id == User.id)

        if search:
            keyword = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Patient.name.ilike(keyword),
                    User.name.ilike(keyword),
                    User.phone.ilike(keyword),
                )
            )
        if gender:
            query = query.filter(Patient.gender == gender)
        if cognitive_status:
            query = query.filter(Patient.cognitive_status == cognitive_status)
        if mobility_status:
            query = query.filter(Patient.mobility_status == mobility_status)
        if care_status:
            query = query.filter(Patient.care_status == care_status)

        rows = (
            query.order_by(Patient.created_at.desc(), Patient.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
        assignment_counts = CaregiverService.count_assignments_by_patient(
            db,
            [patient.id for patient, _guardian in rows],
        )

        return [
            AdminPatientService._build_summary(
                patient,
                guardian,
                assignment_count=assignment_counts.get(patient.id, 0),
            )
            for patient, guardian in rows
        ]

    @staticmethod
    def get_patient_detail(
        db: Session,
        patient_id: UUID,
    ) -> AdminPatientDetail | None:
        patient_row = (
            db.query(Patient, User)
            .join(User, Patient.guardian_id == User.id)
            .filter(Patient.id == patient_id)
            .first()
        )
        if patient_row is None:
            return None

        patient, guardian = patient_row
        assignment_rows = (
            db.query(CaregiverAssignment, Caregiver)
            .join(Caregiver, CaregiverAssignment.caregiver_id == Caregiver.id)
            .filter(CaregiverAssignment.patient_id == patient.id)
            .order_by(
                CaregiverAssignment.created_at.desc(),
                CaregiverAssignment.id.desc(),
            )
            .all()
        )

        survey_response = (
            db.query(SurveyResponse)
            .filter(SurveyResponse.patient_id == patient.id)
            .order_by(SurveyResponse.updated_at.desc(), SurveyResponse.id.desc())
            .first()
        )
        ai_request = None
        ai_report = None
        report_revision = None
        if survey_response is not None:
            ai_request = (
                db.query(AIRequest)
                .filter(AIRequest.survey_response_id == survey_response.id)
                .order_by(AIRequest.created_at.desc(), AIRequest.id.desc())
                .first()
            )
            ai_report = (
                db.query(AIReport)
                .filter(AIReport.survey_response_id == survey_response.id)
                .order_by(AIReport.created_at.desc(), AIReport.id.desc())
                .first()
            )
            if ai_report is not None:
                report_revision = (
                    db.query(ReportRevision)
                    .filter(ReportRevision.ai_report_id == ai_report.id)
                    .order_by(
                        ReportRevision.updated_at.desc(),
                        ReportRevision.id.desc(),
                    )
                    .first()
                )

        summary = AdminPatientService._build_summary(
            patient,
            guardian,
            assignment_count=len(assignment_rows),
        )
        return AdminPatientDetail(
            **summary.model_dump(),
            relation=patient.relation,
            phone=patient.phone,
            diagnosis=patient.diagnosis,
            address=patient.address,
            memo=patient.memo,
            assignments=[
                AdminPatientAssignmentSummary(
                    id=assignment.id,
                    caregiver_id=caregiver.id,
                    caregiver_name=caregiver.name,
                    status=assignment.status,
                    start_date=assignment.start_date,
                    end_date=assignment.end_date,
                )
                for assignment, caregiver in assignment_rows
            ],
            workflow=AdminPatientWorkflowSummary(
                survey_response_id=survey_response.id if survey_response else None,
                survey_response_status=survey_response.status if survey_response else None,
                survey_submitted_at=survey_response.submitted_at if survey_response else None,
                ai_request_id=ai_request.id if ai_request else None,
                ai_request_status=ai_request.status if ai_request else None,
                ai_report_id=ai_report.id if ai_report else None,
                ai_generation_status=ai_report.generation_status if ai_report else None,
                report_revision_id=report_revision.id if report_revision else None,
                review_status=report_revision.review_status if report_revision else None,
            ),
        )

    @staticmethod
    def _build_summary(
        patient: Patient,
        guardian: User,
        *,
        assignment_count: int,
    ) -> AdminPatientSummary:
        return AdminPatientSummary(
            id=patient.id,
            guardian_id=patient.guardian_id,
            guardian_name=guardian.name,
            guardian_phone=guardian.phone,
            name=patient.name,
            birth_date=patient.birth_date,
            age=AdminPatientService._calculate_age(patient.birth_date),
            gender=patient.gender,
            cognitive_status=patient.cognitive_status,
            mobility_status=patient.mobility_status,
            care_status=patient.care_status,
            assignment_count=assignment_count,
            care_record_count=0,
            schedule_count=0,
            created_at=patient.created_at,
            updated_at=patient.updated_at,
        )

    @staticmethod
    def _calculate_age(birth_date: date | None) -> int | None:
        if birth_date is None:
            return None

        today = date.today()
        age = today.year - birth_date.year
        if (today.month, today.day) < (birth_date.month, birth_date.day):
            age -= 1
        return age
