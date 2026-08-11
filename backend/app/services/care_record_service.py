from datetime import date
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.care_record import CareRecord
from app.models.caregiver_assignment import (
    CaregiverAssignment,
)
from app.schemas.care_record import (
    CareRecordUpsert,
    ScheduleChecklistUpsert,
)
from app.models.caregiver import (
    Caregiver,
)
from app.models.in_app_notification import (
    InAppNotificationCategory,
    InAppNotificationPriority,
    InAppNotificationType,
)
from app.models.patient import (
    Patient,
)
from app.services.in_app_notification_service import (
    InAppNotificationService,
)
from app.services.operational_event_service import OperationalEventService


def has_substantive_care_detail(
    record: CareRecord,
) -> bool:
    return any(
        bool(value)
        for value in (
            record.work_minutes,
            record.night_minutes,
            record.holiday_minutes,
            record.checklist,
            record.observation,
            record.meals,
            record.bowel_sleep,
            record.handover,
        )
    )


class CareRecordService:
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
                CaregiverAssignment.id
                == assignment_id,
                CaregiverAssignment.caregiver_id
                == caregiver_id,
            )
            .first()
        )

    @staticmethod
    def get_daily_record(
        db: Session,
        *,
        assignment_id: UUID,
        care_date: date,
        caregiver_id: UUID,
    ) -> CareRecord | None:
        return (
            db.query(CareRecord)
            .filter(
                CareRecord.assignment_id
                == assignment_id,
                CareRecord.care_date
                == care_date,
                CareRecord.caregiver_id
                == caregiver_id,
            )
            .first()
        )

    @staticmethod
    def upsert_daily_record(
        db: Session,
        *,
        assignment:
            CaregiverAssignment,
        caregiver_id: UUID,
        actor_user_id: UUID,
        payload: CareRecordUpsert,
    ) -> CareRecord:
        record = (
            CareRecordService
            .get_daily_record(
                db,
                assignment_id=(
                    assignment.id
                ),
                care_date=(
                    payload.care_date
                ),
                caregiver_id=(
                    caregiver_id
                ),
            )
        )

        had_substantive_detail = (
            record is not None
            and has_substantive_care_detail(
                record
            )
        )

        if record is None:
            record = CareRecord(
                assignment_id=(
                    assignment.id
                ),
                patient_id=(
                    assignment.patient_id
                ),
                caregiver_id=(
                    caregiver_id
                ),
                care_date=(
                    payload.care_date
                ),
            )

            db.add(record)

        record.work_minutes = payload.work_minutes
        record.night_minutes = payload.night_minutes
        record.holiday_minutes = payload.holiday_minutes
        record.checklist = (
            payload.checklist
        )
        record.observation = (
            payload.observation
        )
        record.meals = payload.meals
        record.bowel_sleep = (
            payload.bowel_sleep
        )
        record.handover = (
            payload.handover
        )
        record.risk_level = payload.risk_level
        record.risk_category = payload.risk_category

        db.flush()

        has_new_substantive_detail = (
            has_substantive_care_detail(
                record
            )
        )

        if (
            not had_substantive_detail
            and has_new_substantive_detail
        ):
            patient = db.get(
                Patient,
                assignment.patient_id,
            )

            caregiver = db.get(
                Caregiver,
                caregiver_id,
            )

            patient_name = (
                patient.name
                if patient is not None
                else "환자"
            )

            (
                InAppNotificationService
                .create_notification(
                    db,
                    recipient_user_id=(
                        assignment.guardian_id
                    ),
                    actor_user_id=(
                        caregiver.user_id
                        if caregiver
                        is not None
                        else None
                    ),
                    notification_type=(
                        InAppNotificationType
                        .CARE_RECORD_CREATED
                    ),
                    category=(
                        InAppNotificationCategory
                        .CARE_RECORD
                    ),
                    priority=(
                        InAppNotificationPriority
                        .NORMAL
                    ),
                    title=(
                        f"{patient_name} 환자의 "
                        "새 돌봄 기록이 "
                        "등록되었습니다."
                    ),
                    description=(
                        f"{payload.care_date.isoformat()} "
                        "돌봄 기록을 확인할 수 있습니다."
                    ),
                    action_url=(
                        "/guardian/patients/"
                        f"{assignment.patient_id}"
                        "?tab=care-records"
                    ),
                    dedupe_key=(
                        "care-record-created:"
                        f"{assignment.id}:"
                        f"{payload.care_date.isoformat()}:"
                        f"{assignment.guardian_id}"
                    ),
                    payload={
                        "record_id": str(
                            record.id
                        ),
                        "assignment_id": str(
                            assignment.id
                        ),
                        "patient_id": str(
                            assignment.patient_id
                        ),
                        "care_date": (
                            payload.care_date
                            .isoformat()
                        ),
                    },
                )
            )

        db.commit()
        db.refresh(record)

        OperationalEventService.track_care_record_risk_safely(
            db,
            care_record_id=record.id,
            target_user_id=assignment.guardian_id,
            high_risk=record.risk_level == "HIGH",
            actor_user_id=actor_user_id,
        )

        return record

    @staticmethod
    def upsert_daily_schedule_checklist(
        db: Session,
        *,
        assignment: CaregiverAssignment,
        caregiver_id: UUID,
        payload: ScheduleChecklistUpsert,
    ) -> CareRecord:
        record = (
            CareRecordService
            .get_daily_record(
                db,
                assignment_id=(
                    assignment.id
                ),
                care_date=(
                    payload.care_date
                ),
                caregiver_id=(
                    caregiver_id
                ),
            )
        )

        if record is None:
            record = CareRecord(
                assignment_id=(
                    assignment.id
                ),
                patient_id=(
                    assignment.patient_id
                ),
                caregiver_id=(
                    caregiver_id
                ),
                care_date=(
                    payload.care_date
                ),
            )

            db.add(record)

        item_ids = list(
            dict.fromkeys(
                payload.item_ids
            )
        )

        item_id_set = set(
            item_ids
        )

        checked_item_ids = [
            item_id
            for item_id in dict.fromkeys(
                payload.checked_item_ids
            )
            if item_id in item_id_set
        ]

        record.schedule_checklist = {
            "report_revision_id": str(
                payload.report_revision_id
            ),
            "item_ids": item_ids,
            "checked_item_ids": (
                checked_item_ids
            ),
        }

        db.commit()
        db.refresh(record)

        return record

    @staticmethod
    def list_records(
        db: Session,
        *,
        caregiver_id: UUID,
        patient_id: UUID | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        skip: int = 0,
        limit: int = 50,
    ) -> list[CareRecord]:
        query = db.query(CareRecord).filter(
            CareRecord.caregiver_id
            == caregiver_id
        )

        if patient_id is not None:
            query = query.filter(
                CareRecord.patient_id
                == patient_id
            )

        if date_from is not None:
            query = query.filter(
                CareRecord.care_date
                >= date_from
            )

        if date_to is not None:
            query = query.filter(
                CareRecord.care_date
                <= date_to
            )

        return (
            query.order_by(
                CareRecord.care_date.desc(),
                CareRecord.updated_at.desc(),
            )
            .offset(skip)
            .limit(limit)
            .all()
        )

    @staticmethod
    def get_record(
        db: Session,
        *,
        record_id: UUID,
        caregiver_id: UUID,
    ) -> CareRecord | None:
        return (
            db.query(CareRecord)
            .filter(
                CareRecord.id == record_id,
                CareRecord.caregiver_id
                == caregiver_id,
            )
            .first()
        )
