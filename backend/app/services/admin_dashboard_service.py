from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.ai_request import (
    AIRequest,
    AIRequestStatus,
)
from app.models.audit_log import (
    AuditLog,
)
from app.models.caregiver_assignment import (
    CaregiverAssignment,
    CaregiverAssignmentStatus,
)
from app.models.patient import Patient
from app.models.user import (
    User,
    UserRole,
)
from app.schemas.admin_dashboard import (
    AdminDashboardSummary,
)
from app.services.operational_event_service import OperationalEventService


class AdminDashboardService:
    @staticmethod
    def get_summary(
        db: Session,
    ) -> AdminDashboardSummary:
        user_count_rows = (
            db.query(
                User.role,
                func.count(User.id),
            )
            .group_by(User.role)
            .all()
        )

        user_counts = {
            role: int(count)
            for role, count
            in user_count_rows
        }

        guardian_users = (
            user_counts.get(
                UserRole.GUARDIAN.value,
                0,
            )
        )

        caregiver_users = (
            user_counts.get(
                UserRole.CAREGIVER.value,
                0,
            )
        )

        admin_users = (
            user_counts.get(
                UserRole.ADMIN.value,
                0,
            )
        )

        total_users = (
            guardian_users
            + caregiver_users
            + admin_users
        )

        total_patients = int(
            db.query(
                func.count(Patient.id)
            ).scalar()
            or 0
        )

        active_patients = int(
            db.query(
                func.count(Patient.id)
            )
            .filter(
                Patient.care_status
                == "ACTIVE"
            )
            .scalar()
            or 0
        )

        total_assignments = int(
            db.query(
                func.count(
                    CaregiverAssignment.id
                )
            ).scalar()
            or 0
        )

        # 수락 완료 상태와 실제 돌봄 진행 상태를
        # 현재 운영 중인 배정으로 집계합니다.
        active_assignments = int(
            db.query(
                func.count(
                    CaregiverAssignment.id
                )
            )
            .filter(
                CaregiverAssignment.status.in_(
                    [
                        (
                            CaregiverAssignmentStatus
                            .ACCEPTED.value
                        ),
                        (
                            CaregiverAssignmentStatus
                            .ACTIVE.value
                        ),
                    ]
                )
            )
            .scalar()
            or 0
        )

        # 보호자가 요청한 뒤 관리자의
        # 1차 승인을 기다리는 AI 요청입니다.
        pending_ai_requests = int(
            db.query(
                func.count(
                    AIRequest.id
                )
            )
            .filter(
                AIRequest.status
                == (
                    AIRequestStatus
                    .REQUESTED.value
                )
            )
            .scalar()
            or 0
        )

        audit_log_count = int(
            db.query(
                func.count(AuditLog.id)
            ).scalar()
            or 0
        )
        open_high_risk_operational_log_count = (
            OperationalEventService.count_open_high_risk_events(db)
        )

        return AdminDashboardSummary(
            total_users=total_users,
            guardian_users=guardian_users,
            caregiver_users=(
                caregiver_users
            ),
            admin_users=admin_users,
            total_patients=total_patients,
            active_patients=(
                active_patients
            ),
            total_assignments=(
                total_assignments
            ),
            active_assignments=(
                active_assignments
            ),
            pending_ai_requests=(
                pending_ai_requests
            ),
            audit_log_count=(
                audit_log_count
            ),
            open_high_risk_operational_log_count=(
                open_high_risk_operational_log_count
            ),
        )
