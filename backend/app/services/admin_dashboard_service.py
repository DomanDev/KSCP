from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.models.ai_request import (
    AIRequest,
    AIRequestStatus,
)
from app.models.ai_report import (
    AIReport,
    AIReportGenerationStatus,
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

        # 관리자 AI 승인 화면의 "승인 대기" 탭과
        # 동일한 범위로 집계합니다.
        #
        # 1) 보호자 요청 후 1차 승인 전 REQUESTED
        # 2) 1차 승인 후 최종 승인 전 APPROVED
        #
        # 단, AI 생성 실패 또는 관리자 검토에서
        # 최종 반려된 항목은 승인 대기에서 제외합니다.
        pending_ai_requests = int(
            db.query(
                func.count(
                    func.distinct(
                        AIRequest.id
                    )
                )
            )
            .join(
                AIReport,
                AIReport.id
                == AIRequest.ai_report_id,
            )
            .outerjoin(
                ReportRevision,
                ReportRevision.ai_report_id
                == AIReport.id,
            )
            .filter(
                AIRequest.status.in_(
                    [
                        AIRequestStatus
                        .REQUESTED.value,
                        AIRequestStatus
                        .APPROVED.value,
                    ]
                ),
                AIReport.generation_status
                != (
                    AIReportGenerationStatus
                    .FAILED.value
                ),
                or_(
                    ReportRevision.id.is_(
                        None
                    ),
                    ReportRevision
                    .review_status
                    .in_(
                        [
                            ReportRevisionStatus
                            .DRAFT.value,
                            ReportRevisionStatus
                            .UNDER_REVIEW.value,
                            ReportRevisionStatus
                            .REVISED.value,
                        ]
                    ),
                ),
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
        open_high_operational_log_count = (
            OperationalEventService
            .count_open_high_events(db)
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
            open_high_operational_log_count=(
                open_high_operational_log_count
            ),
        )
