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
from app.models.report_revision import (
    ReportRevision,
    ReportRevisionStatus,
)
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

        # 실제 돌봄이 시작된 ACTIVE 상태만
        # 활성 배정으로 집계합니다.
        active_assignments = int(
            db.query(
                func.count(
                    CaregiverAssignment.id
                )
            )
            .filter(
                CaregiverAssignment.status
                == (
                    CaregiverAssignmentStatus
                    .ACTIVE.value
                )
            )
            .scalar()
            or 0
        )

        # 보호자가 요청한 뒤 간병인의 응답을
        # 기다리고 있는 배정입니다.
        pending_assignment_requests = int(
            db.query(
                func.count(
                    CaregiverAssignment.id
                )
            )
            .filter(
                CaregiverAssignment.status
                == (
                    CaregiverAssignmentStatus
                    .REQUESTED.value
                )
            )
            .scalar()
            or 0
        )

        # 간병인이 돌봄 완료를 요청했지만
        # 보호자가 아직 최종 확정하지 않은 배정입니다.
        pending_care_completion_confirmations = int(
            db.query(
                func.count(
                    CaregiverAssignment.id
                )
            )
            .filter(
                CaregiverAssignment.status
                == (
                    CaregiverAssignmentStatus
                    .ACTIVE.value
                ),
                CaregiverAssignment
                .caregiver_completion_requested_at
                .isnot(None),
                CaregiverAssignment
                .completed_at
                .is_(None),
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

        # 관리자의 최종 승인이 완료되어
        # 실제 사용할 수 있는 AI 케어 스케줄입니다.
        approved_ai_schedules = int(
            db.query(
                func.count(
                    ReportRevision.id
                )
            )
            .filter(
                ReportRevision.review_status
                == (
                    ReportRevisionStatus
                    .APPROVED.value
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
            pending_assignment_requests=(
                pending_assignment_requests
            ),
            pending_care_completion_confirmations=(
                pending_care_completion_confirmations
            ),
            pending_ai_requests=(
                pending_ai_requests
            ),
            approved_ai_schedules=(
                approved_ai_schedules
            ),
            audit_log_count=(
                audit_log_count
            ),
            open_high_risk_operational_log_count=(
                open_high_risk_operational_log_count
            ),
        )
