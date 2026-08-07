from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.models.user import User
from app.models.audit_log import AuditActorRole, AuditLogAction, AuditTargetType
from app.schemas.patient import AdminPatientDetail, AdminPatientSummary
from app.services.admin_patient_service import AdminPatientService
from app.services.audit_service import AuditService

router = APIRouter()


@router.get("", response_model=list[AdminPatientSummary])
def list_admin_patients(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    search: str | None = Query(default=None, min_length=1, max_length=100),
    gender: str | None = Query(default=None, max_length=20),
    cognitive_status: str | None = Query(default=None, max_length=50),
    mobility_status: str | None = Query(default=None, max_length=50),
    care_status: str | None = Query(default=None, max_length=30),
    db: Session = Depends(get_db),
    _current_admin: User = Depends(require_admin),
) -> list[AdminPatientSummary]:
    return AdminPatientService.list_patients(
        db,
        skip=skip,
        limit=limit,
        search=search,
        gender=gender,
        cognitive_status=cognitive_status,
        mobility_status=mobility_status,
        care_status=care_status,
    )


@router.get("/{patient_id}", response_model=AdminPatientDetail)
def get_admin_patient(
    patient_id: UUID,
    request: Request,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
) -> AdminPatientDetail:
    patient = AdminPatientService.get_patient_detail(db, patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient not found.",
        )
    AuditService.create_audit_log(
        db,
        actor_user_id=current_admin.id,
        actor_role=AuditActorRole.ADMIN,
        action=AuditLogAction.ADMIN_VIEWED_PATIENT_DETAIL,
        target_type=AuditTargetType.PATIENT,
        target_id=patient_id,
        target_user_id=patient.guardian_id,
        metadata={
            "endpoint": "get_admin_patient",
            "success": True,
            "patient_id": patient_id,
        },
        request=request,
    )
    return patient
