from datetime import date, datetime, timezone
from uuid import UUID

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.caregiver import Caregiver, CaregiverStatus
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.patient import Patient
from app.models.report_revision import (
    ReportRevision,
    ReportRevisionStatus,
)
from app.models.survey import SurveyResponse
from app.models.user import User
from app.schemas.caregiver import CaregiverAssignmentRead
from app.core.service_time import (get_service_today,)

class CaregiverService:
    CAREGIVER_PATIENT_VISIBLE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }
    
    ACTIVE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.REQUESTED.value,
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }   

    ADMIN_CANCELLABLE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.REQUESTED.value,
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }

    GUARDIAN_CANCELLABLE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.REQUESTED.value,
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
    }
    
    CAREGIVER_SCHEDULE_VISIBLE_ASSIGNMENT_STATUSES = {
        CaregiverAssignmentStatus.REQUESTED.value,
        CaregiverAssignmentStatus.ACCEPTED.value,
        CaregiverAssignmentStatus.ACTIVE.value,
        CaregiverAssignmentStatus.COMPLETED.value,
    }

    ADMIN_ALLOWED_ASSIGNMENT_STATUSES = {
        assignment_status.value
        for assignment_status in CaregiverAssignmentStatus
    }

    ADMIN_ASSIGNMENT_STATUS_TRANSITIONS = {
        CaregiverAssignmentStatus.REQUESTED.value: {
            CaregiverAssignmentStatus.CANCELLED.value,
        },
        CaregiverAssignmentStatus.ACCEPTED.value: {
            CaregiverAssignmentStatus.ACTIVE.value,
            CaregiverAssignmentStatus.CANCELLED.value,
        },
        CaregiverAssignmentStatus.ACTIVE.value: {
            CaregiverAssignmentStatus.COMPLETED.value,
            CaregiverAssignmentStatus.CANCELLED.value,
        },
        CaregiverAssignmentStatus.REJECTED.value: set(),
        CaregiverAssignmentStatus.CANCELLED.value: set(),
        CaregiverAssignmentStatus.COMPLETED.value: set(),
    }
    

    @staticmethod
    def list_available_caregivers(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        search: str | None = None,
        service: str | None = None,
        region: str | None = None,
    ) -> list[Caregiver]:
        query = db.query(Caregiver).filter(Caregiver.status == CaregiverStatus.ACTIVE.value)

        if search:
            keyword = f"%{search.strip()}%"
            query = query.filter(Caregiver.name.ilike(keyword))
        if service:
            query = query.filter(Caregiver.services.contains([service]))
        if region:
            query = query.filter(Caregiver.service_regions.contains([region]))

        return (
            query.order_by(Caregiver.rating.desc().nullslast(), Caregiver.created_at.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def list_admin_caregivers(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        search: str | None = None,
        status: str | None = None,
    ) -> list[Caregiver]:
        query = db.query(Caregiver)

        if search:
            keyword = f"%{search.strip()}%"
            query = query.filter(
                or_(
                    Caregiver.name.ilike(keyword),
                    Caregiver.phone.ilike(keyword),
                )
            )
        if status:
            query = query.filter(Caregiver.status == status)

        return (
            query.order_by(Caregiver.created_at.desc(), Caregiver.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def get_caregiver(db: Session, caregiver_id: UUID) -> Caregiver | None:
        return db.query(Caregiver).filter(Caregiver.id == caregiver_id).first()
    
    @staticmethod
    def get_caregiver_by_user_id(
        db: Session,
        user_id: UUID,
    ) -> Caregiver | None:
        return (
            db.query(Caregiver)
            .filter(
                Caregiver.user_id == user_id,
                Caregiver.status
                == CaregiverStatus.ACTIVE.value,
            )
            .first()
        )

    @staticmethod
    def list_assigned_patient_rows(
        db: Session,
        *,
        caregiver_id: UUID,
    ) -> list[
        tuple[
            CaregiverAssignment,
            Patient,
            User,
        ]
    ]:
        rows = (
            db.query(
                CaregiverAssignment,
                Patient,
                User,
            )
            .join(
                Patient,
                Patient.id
                == CaregiverAssignment.patient_id,
            )
            .join(
                User,
                User.id == Patient.guardian_id,
            )
            .filter(
                CaregiverAssignment.caregiver_id
                == caregiver_id,
                CaregiverAssignment.status.in_(
                    CaregiverService
                    .CAREGIVER_PATIENT_VISIBLE_ASSIGNMENT_STATUSES
                ),
            )
            .order_by(
                CaregiverAssignment.updated_at.desc(),
                CaregiverAssignment.id.desc(),
            )
            .all()
        )

        latest_by_patient: dict[
            UUID,
            tuple[
                CaregiverAssignment,
                Patient,
                User,
            ],
        ] = {}

        for assignment, patient, guardian in rows:
            if patient.id not in latest_by_patient:
                latest_by_patient[patient.id] = (
                    assignment,
                    patient,
                    guardian,
                )

        return list(latest_by_patient.values())


    @staticmethod
    def get_assigned_patient_row(
        db: Session,
        *,
        caregiver_id: UUID,
        patient_id: UUID,
    ) -> (
        tuple[
            CaregiverAssignment,
            Patient,
            User,
        ]
        | None
    ):
        return (
            db.query(
                CaregiverAssignment,
                Patient,
                User,
            )
            .join(
                Patient,
                Patient.id
                == CaregiverAssignment.patient_id,
            )
            .join(
                User,
                User.id == Patient.guardian_id,
            )
            .filter(
                CaregiverAssignment.caregiver_id
                == caregiver_id,
                CaregiverAssignment.patient_id
                == patient_id,
                CaregiverAssignment.status.in_(
                    CaregiverService
                    .CAREGIVER_PATIENT_VISIBLE_ASSIGNMENT_STATUSES
                ),
            )
            .order_by(
                CaregiverAssignment.updated_at.desc(),
                CaregiverAssignment.id.desc(),
            )
            .first()
        )

    @staticmethod
    def get_active_caregiver(db: Session, caregiver_id: UUID) -> Caregiver | None:
        return (
            db.query(Caregiver)
            .filter(
                Caregiver.id == caregiver_id,
                Caregiver.status == CaregiverStatus.ACTIVE.value,
            )
            .first()
        )

    @staticmethod
    def update_caregiver(
        db: Session,
        caregiver: Caregiver,
        update_data: dict,
    ) -> Caregiver:
        status = update_data.get("status")
        if status is not None and status not in {status.value for status in CaregiverStatus}:
            raise ValueError("Invalid caregiver status.")

        for field, value in update_data.items():
            setattr(caregiver, field, value)

        db.commit()
        db.refresh(caregiver)
        return caregiver

    @staticmethod
    def get_owned_patient(db: Session, patient_id: UUID, guardian_id: UUID) -> Patient | None:
        return (
            db.query(Patient)
            .filter(Patient.id == patient_id, Patient.guardian_id == guardian_id)
            .first()
        )

    @staticmethod
    def get_owned_approved_schedule(
        db: Session,
        *,
        report_revision_id: UUID,
        patient_id: UUID,
        guardian_id: UUID,
    ) -> ReportRevision | None:
        return (
            db.query(ReportRevision)
            .join(
                SurveyResponse,
                ReportRevision.survey_response_id
                == SurveyResponse.id,
            )
            .filter(
                ReportRevision.id == report_revision_id,
                ReportRevision.user_id == guardian_id,
                ReportRevision.review_status
                == ReportRevisionStatus.APPROVED.value,
                SurveyResponse.patient_id == patient_id,
                SurveyResponse.user_id == guardian_id,
            )
            .first()
        )
    
    @staticmethod
    def get_active_assignment_for_pair(
        db: Session,
        *,
        patient_id: UUID,
        caregiver_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.patient_id == patient_id,
                CaregiverAssignment.caregiver_id
                == caregiver_id,
                CaregiverAssignment.status.in_(
                    CaregiverService.ACTIVE_ASSIGNMENT_STATUSES
                ),
            )
            .first()
        )
    
    @staticmethod
    def get_patient(db: Session, patient_id: UUID) -> Patient | None:
        return db.query(Patient).filter(Patient.id == patient_id).first()

    @staticmethod
    def create_assignment(
        db: Session,
        *,
        patient: Patient,
        caregiver: Caregiver,
        report_revision_id: UUID,
        guardian_id: UUID,
        requested_by: UUID,
        hourly_rate,
        memo: str | None,
        start_date: date,
        end_date: date,
    ) -> CaregiverAssignment:
        CaregiverService._validate_assignment_dates(start_date, end_date)
        assignment = CaregiverAssignment(
            patient_id=patient.id,
            report_revision_id=report_revision_id,
            guardian_id=guardian_id,
            caregiver_id=caregiver.id,
            hourly_rate=hourly_rate,
            start_date=start_date,
            end_date=end_date,
            status=CaregiverAssignmentStatus.REQUESTED.value,
            memo=memo,
            requested_by=requested_by,
        )
        db.add(assignment)
        db.commit()
        db.refresh(assignment)
        return assignment

    @staticmethod
    def get_assignment(
        db: Session,
        assignment_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id
                == assignment_id
            )
            .first()
        )

    @staticmethod
    def get_assignment_for_update(
        db: Session,
        assignment_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id
                == assignment_id
            )
            .with_for_update()
            .first()
        )

    @staticmethod
    def get_guardian_assignment(
        db: Session,
        assignment_id: UUID,
        guardian_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id == assignment_id,
                CaregiverAssignment.guardian_id == guardian_id,
            )
            .first()
        )

    @staticmethod
    def get_guardian_assignment_for_update(
        db: Session,
        assignment_id: UUID,
        guardian_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id == assignment_id,
                CaregiverAssignment.guardian_id
                == guardian_id,
            )
            .with_for_update()
            .first()
        )

    @staticmethod
    def list_guardian_assignments(
        db: Session,
        *,
        guardian_id: UUID,
        skip: int = 0,
        limit: int = 50,
    ) -> list[CaregiverAssignmentRead]:
        rows = (
            db.query(CaregiverAssignment, Patient, Caregiver)
            .join(Patient, CaregiverAssignment.patient_id == Patient.id)
            .join(Caregiver, CaregiverAssignment.caregiver_id == Caregiver.id)
            .filter(CaregiverAssignment.guardian_id == guardian_id)
            .order_by(CaregiverAssignment.created_at.desc(), CaregiverAssignment.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
        return [
            CaregiverService._build_assignment_read(assignment, patient, None, caregiver)
            for assignment, patient, caregiver in rows
        ]

    @staticmethod
    def list_received_assignments(
        db: Session,
        *,
        caregiver_id: UUID,
        skip: int = 0,
        limit: int = 50,
    ) -> list[CaregiverAssignmentRead]:
        rows = (
            db.query(
                CaregiverAssignment,
                Patient,
                User,
                Caregiver,
            )
            .join(
                Patient,
                CaregiverAssignment.patient_id
                == Patient.id,
            )
            .join(
                User,
                CaregiverAssignment.guardian_id
                == User.id,
            )
            .join(
                Caregiver,
                CaregiverAssignment.caregiver_id
                == Caregiver.id,
            )
            .filter(
                CaregiverAssignment.caregiver_id
                == caregiver_id
            )
            .order_by(
                CaregiverAssignment.created_at.desc(),
                CaregiverAssignment.id.desc(),
            )
            .offset(skip)
            .limit(limit)
            .all()
        )

        return [
            CaregiverService._build_assignment_read(
                assignment,
                patient,
                guardian,
                caregiver,
            )
            for (
                assignment,
                patient,
                guardian,
                caregiver,
            ) in rows
        ]

    @staticmethod
    def get_assignment_for_caregiver(
        db: Session,
        *,
        assignment_id: UUID,
        caregiver_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id == assignment_id,
                CaregiverAssignment.caregiver_id
                == caregiver_id,
            )
            .first()
        )

    @staticmethod
    def get_approved_schedule_for_assignment(
        db: Session,
        *,
        assignment: CaregiverAssignment,
    ) -> tuple[ReportRevision, Patient] | None:
        if assignment.report_revision_id is None:
            return None

        return (
            db.query(
                ReportRevision,
                Patient,
            )
            .join(
                SurveyResponse,
                ReportRevision.survey_response_id
                == SurveyResponse.id,
            )
            .join(
                Patient,
                SurveyResponse.patient_id == Patient.id,
            )
            .filter(
                ReportRevision.id
                == assignment.report_revision_id,
                ReportRevision.review_status
                == ReportRevisionStatus.APPROVED.value,
                ReportRevision.user_id
                == assignment.guardian_id,
                SurveyResponse.id
                == ReportRevision.survey_response_id,
                SurveyResponse.patient_id
                == assignment.patient_id,
                SurveyResponse.user_id
                == assignment.guardian_id,
                Patient.id == assignment.patient_id,
                Patient.guardian_id
                == assignment.guardian_id,
            )
            .first()
        )

    @staticmethod
    def get_received_assignment(
        db: Session,
        *,
        assignment_id: UUID,
        caregiver_id: UUID,
    ) -> CaregiverAssignment | None:
        return (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.id == assignment_id,
                CaregiverAssignment.caregiver_id
                == caregiver_id,
            )
            .with_for_update()
            .first()
        )

    @staticmethod
    def accept_received_assignment(
        db: Session,
        *,
        assignment: CaregiverAssignment,
        caregiver_user: User,
    ) -> CaregiverAssignment:
        if (
            assignment.status
            != CaregiverAssignmentStatus.REQUESTED.value
        ):
            raise ValueError(
                "Only requested assignments can be accepted."
            )

        existing_confirmed_assignment = (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.patient_id
                == assignment.patient_id,
                CaregiverAssignment.id != assignment.id,
                CaregiverAssignment.status.in_(
                    [
                        CaregiverAssignmentStatus.ACCEPTED.value,
                        CaregiverAssignmentStatus.ACTIVE.value,
                    ]
                ),
            )
            .with_for_update()
            .first()
        )

        if existing_confirmed_assignment is not None:
            raise ValueError(
                "The patient already has a confirmed caregiver assignment."
            )

        now = datetime.now(timezone.utc)

        assignment.status = (
            CaregiverAssignmentStatus.ACCEPTED.value
        )
        assignment.approved_by = caregiver_user.id
        assignment.approved_at = now

        patient = CaregiverService.get_patient(
            db,
            assignment.patient_id,
        )

        if patient is not None:
            patient.care_status = "ASSIGNED"

        other_pending_assignments = (
            db.query(CaregiverAssignment)
            .filter(
                CaregiverAssignment.patient_id
                == assignment.patient_id,
                CaregiverAssignment.id != assignment.id,
                CaregiverAssignment.status
                == CaregiverAssignmentStatus.REQUESTED.value,
            )
            .all()
        )

        for other_assignment in other_pending_assignments:
            other_assignment.status = (
                CaregiverAssignmentStatus.CANCELLED.value
            )
            other_assignment.cancelled_at = now

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def start_accepted_assignment(
        db: Session,
        *,
        assignment: CaregiverAssignment,
    ) -> CaregiverAssignment:
        if (
            assignment.status
            != CaregiverAssignmentStatus
            .ACCEPTED.value
        ):
            raise ValueError(
                "Only accepted assignments "
                "can be started."
            )

        if (
            assignment.start_date is None
            or assignment.end_date is None
        ):
            raise ValueError(
                "Assignment period is required."
            )

        today = get_service_today()

        if not (
            assignment.start_date
            <= today
            <= assignment.end_date
        ):
            raise ValueError(
                "Care can only be started "
                "within the assignment period."
            )

        existing_active_assignment = (
            db.query(
                CaregiverAssignment
            )
            .filter(
                CaregiverAssignment.patient_id
                == assignment.patient_id,
                CaregiverAssignment.id
                != assignment.id,
                CaregiverAssignment.status
                == CaregiverAssignmentStatus
                .ACTIVE.value,
            )
            .with_for_update()
            .first()
        )

        if (
            existing_active_assignment
            is not None
        ):
            raise ValueError(
                "The patient already has "
                "another active caregiver "
                "assignment."
            )

        patient = (
            db.query(Patient)
            .filter(
                Patient.id
                == assignment.patient_id
            )
            .with_for_update()
            .first()
        )

        if patient is None:
            raise ValueError(
                "Patient not found."
            )

        assignment.status = (
            CaregiverAssignmentStatus
            .ACTIVE.value
        )

        patient.care_status = "ACTIVE"

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def reject_received_assignment(
        db: Session,
        *,
        assignment: CaregiverAssignment,
        caregiver_user: User,
    ) -> CaregiverAssignment:
        if (
            assignment.status
            != CaregiverAssignmentStatus.REQUESTED.value
        ):
            raise ValueError(
                "Only requested assignments can be rejected."
            )

        now = datetime.now(timezone.utc)

        assignment.status = (
            CaregiverAssignmentStatus.REJECTED.value
        )

        # 현재 모델에는 rejected_by/rejected_at이 없으므로
        # MVP에서는 처리 주체와 시각 필드를 재사용합니다.
        assignment.cancelled_by = caregiver_user.id
        assignment.cancelled_at = now

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def get_assignment_read(
        db: Session,
        assignment_id: UUID,
    ) -> CaregiverAssignmentRead | None:
        row = (
            db.query(
                CaregiverAssignment,
                Patient,
                User,
                Caregiver,
            )
            .join(
                Patient,
                CaregiverAssignment.patient_id
                == Patient.id,
            )
            .join(
                User,
                CaregiverAssignment.guardian_id
                == User.id,
            )
            .join(
                Caregiver,
                CaregiverAssignment.caregiver_id
                == Caregiver.id,
            )
            .filter(
                CaregiverAssignment.id == assignment_id
            )
            .first()
        )

        if row is None:
            return None

        assignment, patient, guardian, caregiver = row

        return CaregiverService._build_assignment_read(
            assignment,
            patient,
            guardian,
            caregiver,
        )

    @staticmethod
    def list_admin_assignments(
        db: Session,
        *,
        skip: int = 0,
        limit: int = 50,
        status: str | None = None,
        patient_id: UUID | None = None,
        guardian_id: UUID | None = None,
        caregiver_id: UUID | None = None,
    ) -> list[CaregiverAssignmentRead]:
        query = (
            db.query(CaregiverAssignment, Patient, User, Caregiver)
            .join(Patient, CaregiverAssignment.patient_id == Patient.id)
            .join(User, CaregiverAssignment.guardian_id == User.id)
            .join(Caregiver, CaregiverAssignment.caregiver_id == Caregiver.id)
        )

        if status:
            query = query.filter(CaregiverAssignment.status == status)
        if patient_id:
            query = query.filter(CaregiverAssignment.patient_id == patient_id)
        if guardian_id:
            query = query.filter(CaregiverAssignment.guardian_id == guardian_id)
        if caregiver_id:
            query = query.filter(CaregiverAssignment.caregiver_id == caregiver_id)

        rows = (
            query.order_by(CaregiverAssignment.created_at.desc(), CaregiverAssignment.id.desc())
            .offset(skip)
            .limit(limit)
            .all()
        )
        return [
            CaregiverService._build_assignment_read(assignment, patient, guardian, caregiver)
            for assignment, patient, guardian, caregiver in rows
        ]

    @staticmethod
    def cancel_guardian_assignment(
        db: Session,
        assignment: CaregiverAssignment,
        guardian: User,
    ) -> CaregiverAssignment:
        current_status = assignment.status

        if (
            current_status
            not in CaregiverService
            .GUARDIAN_CANCELLABLE_ASSIGNMENT_STATUSES
        ):
            raise ValueError(
                "Only REQUESTED, ACCEPTED, or ACTIVE "
                "assignments can be cancelled."
            )

        patient = None
        other_confirmed_assignments: list[
            CaregiverAssignment
        ] = []

        # 확정되거나 진행 중인 배정을 취소할 때는
        # 환자 상태도 같은 트랜잭션에서 조정합니다.
        if current_status in {
            CaregiverAssignmentStatus.ACCEPTED.value,
            CaregiverAssignmentStatus.ACTIVE.value,
        }:
            patient = (
                db.query(Patient)
                .filter(
                    Patient.id == assignment.patient_id
                )
                .with_for_update()
                .first()
            )

            other_confirmed_assignments = (
                db.query(CaregiverAssignment)
                .filter(
                    CaregiverAssignment.patient_id
                    == assignment.patient_id,
                    CaregiverAssignment.id
                    != assignment.id,
                    CaregiverAssignment.status.in_(
                        [
                            CaregiverAssignmentStatus
                            .ACCEPTED.value,
                            CaregiverAssignmentStatus
                            .ACTIVE.value,
                        ]
                    ),
                )
                .with_for_update()
                .all()
            )

        now = datetime.now(timezone.utc)

        assignment.status = (
            CaregiverAssignmentStatus.CANCELLED.value
        )
        assignment.cancelled_by = guardian.id
        assignment.cancelled_at = now

        if patient is not None:
            has_other_active = any(
                item.status
                == CaregiverAssignmentStatus.ACTIVE.value
                for item in other_confirmed_assignments
            )

            has_other_accepted = any(
                item.status
                == CaregiverAssignmentStatus.ACCEPTED.value
                for item in other_confirmed_assignments
            )

            if has_other_active:
                patient.care_status = "ACTIVE"
            elif has_other_accepted:
                patient.care_status = "ASSIGNED"
            else:
                patient.care_status = "REGISTERED"

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def cancel_admin_assignment(
        db: Session,
        assignment: CaregiverAssignment,
        admin: User,
    ) -> CaregiverAssignment:
        current_status = assignment.status

        if (
            current_status
            not in CaregiverService
            .ADMIN_CANCELLABLE_ASSIGNMENT_STATUSES
        ):
            raise ValueError(
                "Only REQUESTED, ACCEPTED, or ACTIVE "
                "assignments can be cancelled by an admin."
            )

        patient = None

        other_confirmed_assignments: list[
            CaregiverAssignment
        ] = []

        # 수락되거나 진행 중인 배정을 취소하면
        # 환자의 돌봄 상태도 함께 재계산합니다.
        if current_status in {
            CaregiverAssignmentStatus
            .ACCEPTED.value,
            CaregiverAssignmentStatus
            .ACTIVE.value,
        }:
            patient = (
                db.query(Patient)
                .filter(
                    Patient.id
                    == assignment.patient_id
                )
                .with_for_update()
                .first()
            )

            other_confirmed_assignments = (
                db.query(
                    CaregiverAssignment
                )
                .filter(
                    CaregiverAssignment
                    .patient_id
                    == assignment.patient_id,

                    CaregiverAssignment.id
                    != assignment.id,

                    CaregiverAssignment.status
                    .in_(
                        [
                            CaregiverAssignmentStatus
                            .ACCEPTED.value,

                            CaregiverAssignmentStatus
                            .ACTIVE.value,
                        ]
                    ),
                )
                .with_for_update()
                .all()
            )

        now = datetime.now(timezone.utc)

        assignment.status = (
            CaregiverAssignmentStatus
            .CANCELLED.value
        )
        assignment.cancelled_by = admin.id
        assignment.cancelled_at = now

        if patient is not None:
            has_other_active = any(
                item.status
                == CaregiverAssignmentStatus
                .ACTIVE.value
                for item
                in other_confirmed_assignments
            )

            has_other_accepted = any(
                item.status
                == CaregiverAssignmentStatus
                .ACCEPTED.value
                for item
                in other_confirmed_assignments
            )

            if has_other_active:
                patient.care_status = "ACTIVE"

            elif has_other_accepted:
                patient.care_status = (
                    "ASSIGNED"
                )

            else:
                patient.care_status = (
                    "REGISTERED"
                )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def update_admin_assignment(
        db: Session,
        assignment: CaregiverAssignment,
        admin: User,
        update_data: dict,
    ) -> CaregiverAssignment:
        current_status = assignment.status

        if (
            current_status
            not in CaregiverService.ADMIN_ALLOWED_ASSIGNMENT_STATUSES
        ):
            raise ValueError(
                f"Invalid current assignment status: {current_status}."
            )

        caregiver_id = update_data.get("caregiver_id")

        # 간병인 변경은 REQUESTED 상태에서만 허용합니다.
        if (
            caregiver_id is not None
            and caregiver_id != assignment.caregiver_id
        ):
            if (
                current_status
                != CaregiverAssignmentStatus.REQUESTED.value
            ):
                raise ValueError(
                    "Caregiver can only be changed while "
                    "the assignment is requested."
                )

            caregiver = CaregiverService.get_active_caregiver(
                db,
                caregiver_id,
            )

            if caregiver is None:
                raise ValueError("Caregiver not found.")

            duplicate_assignment = (
                CaregiverService.get_active_assignment_for_pair(
                    db,
                    patient_id=assignment.patient_id,
                    caregiver_id=caregiver_id,
                )
            )

            if (
                duplicate_assignment is not None
                and duplicate_assignment.id != assignment.id
            ):
                raise ValueError(
                    "An active caregiver assignment already "
                    "exists for this patient and caregiver."
                )

        # 요청에 날짜가 포함되지 않았다면 기존 날짜를 사용합니다.
        start_date = update_data.get(
            "start_date",
            assignment.start_date,
        )
        end_date = update_data.get(
            "end_date",
            assignment.end_date,
        )

        # 종료일이 시작일보다 빠른 기본적인 날짜 오류를 검증합니다.
        CaregiverService._validate_assignment_dates(
            start_date,
            end_date,
        )

        requested_status = update_data.get("status")

        status_changed = (
            requested_status is not None
            and requested_status != current_status
        )

        if requested_status is not None:
            if (
                requested_status
                not in CaregiverService.ADMIN_ALLOWED_ASSIGNMENT_STATUSES
            ):
                raise ValueError(
                    "Invalid assignment status."
                )

        # 상태가 변경되는 경우 허용된 전이인지 확인합니다.
        if status_changed:
            allowed_statuses = (
                CaregiverService
                .ADMIN_ASSIGNMENT_STATUS_TRANSITIONS[
                    current_status
                ]
            )

            if requested_status not in allowed_statuses:
                raise ValueError(
                    "Assignment status cannot change from "
                    f"{current_status} to {requested_status}."
                )

        # 이미 ACTIVE 또는 COMPLETED인 배정의 날짜만 수정할 때도
        # 실제 유효 기간 검증이 실행되어야 합니다.
        dates_changed = (
            "start_date" in update_data
            or "end_date" in update_data
        )

        effective_status = (
            requested_status
            if requested_status is not None
            else current_status
        )

        if status_changed or dates_changed:
            CaregiverService._validate_assignment_effective_dates(
                effective_status,
                start_date,
                end_date,
            )

        # ACTIVE 전환 시 같은 환자에게 다른 확정 배정이 있는지
        # 잠금 조회로 다시 확인합니다.
        if (
            status_changed
            and requested_status
            == CaregiverAssignmentStatus.ACTIVE.value
        ):
            existing_confirmed_assignment = (
                db.query(CaregiverAssignment)
                .filter(
                    CaregiverAssignment.patient_id
                    == assignment.patient_id,
                    CaregiverAssignment.id
                    != assignment.id,
                    CaregiverAssignment.status.in_(
                        [
                            CaregiverAssignmentStatus
                            .ACCEPTED.value,
                            CaregiverAssignmentStatus
                            .ACTIVE.value,
                        ]
                    ),
                )
                .with_for_update()
                .first()
            )

            if existing_confirmed_assignment is not None:
                raise ValueError(
                    "The patient already has another "
                    "confirmed caregiver assignment."
                )

        if status_changed:
            now = datetime.now(timezone.utc)

            # ACTIVE 전환 처리자와 시각을 기록합니다.
            if (
                requested_status
                == CaregiverAssignmentStatus.ACTIVE.value
                and assignment.approved_at is None
            ):
                assignment.approved_by = admin.id
                assignment.approved_at = now

            # CANCELLED 전환 처리자와 시각을 기록합니다.
            if (
                requested_status
                == CaregiverAssignmentStatus.CANCELLED.value
                and assignment.cancelled_at is None
            ):
                assignment.cancelled_by = admin.id
                assignment.cancelled_at = now

            patient = CaregiverService.get_patient(
                db,
                assignment.patient_id,
            )

            if patient is not None:
                if (
                    requested_status
                    == CaregiverAssignmentStatus.ACTIVE.value
                ):
                    patient.care_status = "ACTIVE"

                elif (
                    requested_status
                    == CaregiverAssignmentStatus.COMPLETED.value
                ):
                    patient.care_status = "REGISTERED"

                elif (
                    requested_status
                    == CaregiverAssignmentStatus.CANCELLED.value
                    and current_status
                    in {
                        CaregiverAssignmentStatus.ACCEPTED.value,
                        CaregiverAssignmentStatus.ACTIVE.value,
                    }
                ):
                    patient.care_status = "REGISTERED"

        # 검증이 끝난 뒤에만 실제 필드에 값을 반영합니다.
        for field, value in update_data.items():
            setattr(
                assignment,
                field,
                value,
            )

        db.commit()
        db.refresh(assignment)

        return assignment

    @staticmethod
    def count_assignments_by_patient(db: Session, patient_ids: list[UUID]) -> dict[UUID, int]:
        if not patient_ids:
            return {}

        rows = (
            db.query(CaregiverAssignment.patient_id, func.count(CaregiverAssignment.id))
            .filter(CaregiverAssignment.patient_id.in_(patient_ids))
            .group_by(CaregiverAssignment.patient_id)
            .all()
        )
        return {patient_id: count for patient_id, count in rows}

    @staticmethod
    def _build_assignment_read(
        assignment: CaregiverAssignment,
        patient: Patient | None,
        guardian: User | None,
        caregiver: Caregiver | None,
    ) -> CaregiverAssignmentRead:
        return CaregiverAssignmentRead(
            id=assignment.id,
            patient_id=assignment.patient_id,
            report_revision_id=assignment.report_revision_id,
            guardian_id=assignment.guardian_id,
            caregiver_id=assignment.caregiver_id,
            patient_name=patient.name if patient is not None else None,
            patient_gender=patient.gender if patient is not None else None,
            guardian_name=guardian.name if guardian is not None else None,
            caregiver_name=caregiver.name if caregiver is not None else None,
            hourly_rate=assignment.hourly_rate,
            start_date=assignment.start_date,
            end_date=assignment.end_date,
            status=assignment.status,
            memo=assignment.memo,
            requested_by=assignment.requested_by,
            approved_by=assignment.approved_by,
            cancelled_by=assignment.cancelled_by,
            requested_at=assignment.requested_at,
            approved_at=assignment.approved_at,
            cancelled_at=assignment.cancelled_at,
            created_at=assignment.created_at,
            updated_at=assignment.updated_at,
        )

    @staticmethod
    def _validate_assignment_dates(
        start_date: date,
        end_date: date,
    ) -> None:
        if start_date is not None and end_date is not None and end_date < start_date:
            raise ValueError("Assignment end date cannot be before start date.")

    @staticmethod
    def _validate_assignment_effective_dates(
        assignment_status: str,
        start_date: date | None,
        end_date: date | None,
        *,
        reference_date: date | None = None,
    ) -> None:
        if assignment_status not in {
            CaregiverAssignmentStatus.ACTIVE.value,
            CaregiverAssignmentStatus.COMPLETED.value,
        }:
            return

        if start_date is None or end_date is None:
            raise ValueError(
                "Start date and end date are required "
                "for active or completed assignments."
            )

        effective_date = reference_date or get_service_today()

        if (
            assignment_status
            == CaregiverAssignmentStatus.ACTIVE.value
        ):
            if not (
                start_date
                <= effective_date
                <= end_date
            ):
                raise ValueError(
                    "ACTIVE assignments require today's date "
                    "to be within the assignment period."
                )

        if (
            assignment_status
            == CaregiverAssignmentStatus.COMPLETED.value
            and end_date > effective_date
        ):
            raise ValueError(
                "COMPLETED assignments require the end date "
                "to be today or earlier."
            )