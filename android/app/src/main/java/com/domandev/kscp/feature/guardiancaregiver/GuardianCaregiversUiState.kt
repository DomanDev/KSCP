package com.domandev.kscp.feature.guardiancaregiver

import com.domandev.kscp.data.repository.GuardianApprovedAiSchedule
import com.domandev.kscp.data.repository.GuardianAvailableCaregiver
import com.domandev.kscp.data.repository.GuardianCaregiverReviews
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianCaregiverAssignment
import com.domandev.kscp.data.repository.GuardianCompletedCareHistory
import java.time.LocalDate
import java.time.LocalTime

data class GuardianCaregiversUiState(
    val caregivers:
        List<GuardianAvailableCaregiver> =
        emptyList(),

    val selectedCaregiver:
        GuardianAvailableCaregiver? =
        null,

    val selectedReviews:
        GuardianCaregiverReviews? =
        null,

    val isLoading:
        Boolean = true,

    val isDetailLoading:
        Boolean = false,

    val errorMessage:
        String? = null,

    val detailErrorMessage:
        String? = null,

    val reviewErrorMessage:
        String? = null,

    val isAssignmentDialogOpen:
        Boolean = false,

    val assignmentCaregiver:
        GuardianAvailableCaregiver? =
        null,

    val assignmentPatients:
        List<GuardianPatient> =
        emptyList(),

    val approvedSchedules:
        List<GuardianApprovedAiSchedule> =
        emptyList(),

    val selectedPatientId:
        String? = null,

    val hourlyRate:
        String = "",

    val startDate:
        String = "",

    val endDate:
        String = "",

    val workDays:
        Set<String> =
        emptySet(),

    val dailyStartTime:
        String = "",

    val dailyEndTime:
        String = "",

    val memo:
        String = "",

    val isAssignmentDataLoading:
        Boolean = false,

    val isSubmittingAssignment:
        Boolean = false,

    val showAssignmentValidation:
        Boolean = false,

    val assignmentErrorMessage:
        String? = null,

    val assignmentSuccessMessage:
        String? = null,

    val assignments:
    List<GuardianCaregiverAssignment> =
    emptyList(),

    val isAssignmentsLoading:
        Boolean = false,

    val cancellingAssignmentId:
        String? = null,

    val assignmentListErrorMessage:
        String? = null,

    val assignmentActionMessage:
        String? = null,

    val completionTarget:
        GuardianCaregiverAssignment? =
        null,

    val completionRating:
        Int = 0,

    val completionComment:
        String = "",

    val isCompletingAssignment:
        Boolean = false,

    val completionErrorMessage:
        String? = null,

    val completedHistoryTargetAssignmentId:
        String? = null,

    val completedHistory:
        GuardianCompletedCareHistory? =
        null,

    val isCompletedHistoryLoading:
        Boolean = false,

    val completedHistoryErrorMessage:
        String? = null,
) {
    val isDetailOpen:
        Boolean
        get() =
            selectedCaregiver != null ||
                isDetailLoading

    val selectedPatient:
        GuardianPatient?
        get() {
            val patientId =
                selectedPatientId
                    ?: return null

            return assignmentPatients
                .firstOrNull {
                    it.id ==
                        patientId
                }
        }

    val latestApprovedSchedule:
        GuardianApprovedAiSchedule?
        get() {
            val patientId =
                selectedPatientId
                    ?: return null

            /*
             * /api/results/me는 최신 승인 결과부터
             * 반환하며 Repository도 그 순서를 유지한다.
             */
            return approvedSchedules
                .firstOrNull {
                    it.patientId ==
                        patientId
                }
        }

    val hourlyRateValue:
        Double?
        get() =
            hourlyRate
                .trim()
                .toDoubleOrNull()
                ?.takeIf {
                    it.isFinite() &&
                        it > 0.0
                }

    val parsedStartDate:
        LocalDate?
        get() =
            startDate
                .toLocalDateOrNull()

    val parsedEndDate:
        LocalDate?
        get() =
            endDate
                .toLocalDateOrNull()

    val parsedDailyStartTime:
        LocalTime?
        get() =
            dailyStartTime
                .toLocalTimeOrNull()

    val parsedDailyEndTime:
        LocalTime?
        get() =
            dailyEndTime
                .toLocalTimeOrNull()

    val workScheduleValidationMessage:
        String?
        get() {
            val hasStart =
                dailyStartTime
                    .isNotBlank()

            val hasEnd =
                dailyEndTime
                    .isNotBlank()

            if (
                hasStart !=
                hasEnd
            ) {
                return "예정 근무 시작 시간과 종료 시간을 함께 입력해 주세요."
            }

            if (
                !hasStart
            ) {
                return null
            }

            val start =
                parsedDailyStartTime

            if (
                start == null
            ) {
                return "예정 근무 시작 시간을 HH:mm 형식으로 입력해 주세요."
            }

            val end =
                parsedDailyEndTime

            if (
                end == null
            ) {
                return "예정 근무 종료 시간을 HH:mm 형식으로 입력해 주세요."
            }

            if (
                !end.isAfter(
                    start,
                )
            ) {
                return "예정 근무 종료 시간은 시작 시간보다 늦어야 합니다."
            }

            return null
        }

    val assignmentValidationMessage:
        String?
        get() {
            if (
                assignmentCaregiver ==
                null
            ) {
                return "간병인을 다시 선택해 주세요."
            }

            if (
                selectedPatientId ==
                null
            ) {
                return "환자를 선택해 주세요."
            }

            if (
                latestApprovedSchedule ==
                null
            ) {
                return "선택한 환자에게 최종 승인된 AI 케어 스케줄이 없습니다."
            }

            if (
                hourlyRateValue ==
                null
            ) {
                return "요청 시급은 0원보다 큰 숫자로 입력해 주세요."
            }

            val start =
                parsedStartDate

            if (
                start == null
            ) {
                return "배정 시작일을 YYYY-MM-DD 형식으로 입력해 주세요."
            }

            val end =
                parsedEndDate

            if (
                end == null
            ) {
                return "배정 종료일을 YYYY-MM-DD 형식으로 입력해 주세요."
            }

            if (
                end.isBefore(
                    start,
                )
            ) {
                return "배정 종료일은 시작일과 같거나 이후여야 합니다."
            }

            val workScheduleError =
                workScheduleValidationMessage

            if (
                workScheduleError !=
                null
            ) {
                return workScheduleError
            }

            return null
        }

    val canSubmitAssignment:
        Boolean
        get() =
            !isAssignmentDataLoading &&
                !isSubmittingAssignment &&
                assignmentValidationMessage ==
                null

    val isCompletionDialogOpen:
        Boolean
        get() =
            completionTarget !=
                null

    val canSubmitCompletion:
        Boolean
        get() =
            completionTarget
                ?.canCompleteOnGuardianUi ==
            true &&
                completionRating in
                1..5 &&
                completionComment.length <=
                1000 &&
                !isCompletingAssignment

    val isCompletedHistoryDialogOpen:
        Boolean
        get() =
            completedHistoryTargetAssignmentId !=
                null
}

private fun String.toLocalDateOrNull():
    LocalDate? {

    if (
        isBlank()
    ) {
        return null
    }

    return try {
        LocalDate.parse(
            trim(),
        )
    } catch (
        _: Exception
    ) {
        null
    }
}

private fun String.toLocalTimeOrNull():
    LocalTime? {

    if (
        isBlank()
    ) {
        return null
    }

    return try {
        LocalTime.parse(
            trim(),
        )
    } catch (
        _: Exception
    ) {
        null
    }
}