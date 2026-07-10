from datetime import date

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.patient import Patient
from app.models.user import User
from app.schemas.patient import AdminPatientSummary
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
