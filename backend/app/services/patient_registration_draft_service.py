from sqlalchemy.orm import Session

from app.models.patient_registration_draft import (
    PatientRegistrationDraft,
)
from app.models.user import User
from app.schemas.patient_registration_draft import (
    PatientRegistrationDraftUpsert,
)


class PatientRegistrationDraftService:
    @staticmethod
    def get_my_draft(
        db: Session,
        current_guardian: User,
    ) -> (
        PatientRegistrationDraft
        | None
    ):
        return (
            db.query(
                PatientRegistrationDraft
            )
            .filter(
                PatientRegistrationDraft
                .guardian_id
                == current_guardian.id
            )
            .first()
        )

    @staticmethod
    def upsert_my_draft(
        db: Session,
        *,
        current_guardian: User,
        payload:
            PatientRegistrationDraftUpsert,
    ) -> PatientRegistrationDraft:
        draft = (
            db.query(
                PatientRegistrationDraft
            )
            .filter(
                PatientRegistrationDraft
                .guardian_id
                == current_guardian.id
            )
            .with_for_update()
            .first()
        )

        if draft is None:
            draft = (
                PatientRegistrationDraft(
                    guardian_id=(
                        current_guardian.id
                    ),
                    survey_id=(
                        payload.survey_id
                    ),
                    form_data=(
                        payload.form_data
                    ),
                    current_step=(
                        payload.current_step
                    ),
                )
            )

            db.add(draft)

            return draft

        draft.survey_id = (
            payload.survey_id
        )

        draft.form_data = (
            payload.form_data
        )

        draft.current_step = (
            payload.current_step
        )

        return draft

    @staticmethod
    def delete_my_draft(
        db: Session,
        current_guardian: User,
    ) -> bool:
        draft = (
            PatientRegistrationDraftService
            .get_my_draft(
                db,
                current_guardian,
            )
        )

        if draft is None:
            return False

        db.delete(draft)

        return True