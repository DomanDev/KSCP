package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.CaregiverApi
import com.domandev.kscp.data.remote.dto.CareScheduleDayDto
import com.domandev.kscp.data.remote.dto.CareScheduleTaskDto
import com.domandev.kscp.data.remote.dto.CaregiverAssignmentDto
import com.domandev.kscp.data.remote.dto.CaregiverAssignmentScheduleDto
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.coroutines.CancellationException

data class CaregiverAssignment(
    val id: String,
    val patientId: String,
    val reportRevisionId: String?,
    val guardianId: String,

    val patientName: String,
    val patientGender: String?,
    val guardianName: String?,

    val hourlyRate: String?,
    val startDate: String,
    val endDate: String,

    val workDays:
        List<String> =
        emptyList(),

    val dailyStartTime:
        String? = null,

    val dailyEndTime:
        String? = null,

    val dailyWorkMinutes:
        Int = 0,

    val status: String,
    val memo: String?,

    val requestedAt: String,
    val approvedAt: String?,
    val cancelledAt: String?,

    val caregiverCompletionRequestedAt:
        String? = null,

    val completedAt:
        String? = null,
) {
    val canAccept: Boolean
        get() =
            status == STATUS_REQUESTED

    val canReject: Boolean
        get() =
            status == STATUS_REQUESTED

    val canStart: Boolean
        get() =
            status == STATUS_ACCEPTED

    val isCompletionRequested:
        Boolean
        get() =
            caregiverCompletionRequestedAt !=
                null

    val canEditCareRecords:
        Boolean
        get() =
            status ==
                STATUS_ACTIVE &&
                !isCompletionRequested

    val canViewSchedule: Boolean
        get() =
            reportRevisionId != null &&
                status in
                SCHEDULE_VISIBLE_STATUSES

    companion object {
        const val STATUS_REQUESTED =
            "REQUESTED"

        const val STATUS_ACCEPTED =
            "ACCEPTED"

        const val STATUS_ACTIVE =
            "ACTIVE"

        const val STATUS_REJECTED =
            "REJECTED"

        const val STATUS_CANCELLED =
            "CANCELLED"

        const val STATUS_COMPLETED =
            "COMPLETED"

        private val SCHEDULE_VISIBLE_STATUSES =
            setOf(
                STATUS_REQUESTED,
                STATUS_ACCEPTED,
                STATUS_ACTIVE,
                STATUS_COMPLETED,
            )
    }
}

data class CaregiverAssignmentSchedule(
    val assignmentId: String,
    val patientId: String,
    val patientName: String,
    val reportRevisionId: String,
    val assignmentStatus: String,
    val startDate: String,
    val endDate: String,
    val approvedAt: String?,
    val days:
        List<CaregiverScheduleDay>,
)

data class CaregiverScheduleDay(
    val day: String,
    val tasks:
        List<CaregiverScheduleTask>,
)

data class CaregiverScheduleTask(
    val time: String,
    val category: String,
    val title: String,
    val detail: String,
    val reason: String,
    val priority: String,
)

data class CaregiverAssignedSchedule(
    val assignment:
        CaregiverAssignment,
    val schedule:
        CaregiverAssignmentSchedule,
)

data class CaregiverAssignedScheduleLoadResult(
    val schedules:
        List<CaregiverAssignedSchedule>,
    val assignedPatientCount: Int,
    val missingScheduleCount: Int,
)

class CaregiverAssignmentRepository(
    private val caregiverApi:
        CaregiverApi,
) {

    suspend fun getReceivedAssignments():
        List<CaregiverAssignment> {
        return caregiverApi
            .getReceivedAssignments(
                limit = 100,
            )
            .map {
                it.toDomain()
            }
    }

    suspend fun getAssignmentSchedule(
        assignmentId: String,
    ): CaregiverAssignmentSchedule {
        return caregiverApi
            .getAssignmentSchedule(
                assignmentId,
            )
            .toDomain()
    }

    suspend fun getAssignedSchedules():
        CaregiverAssignedScheduleLoadResult {
        val assignments =
            getReceivedAssignments()
                .filter {
                    it.status ==
                        CaregiverAssignment
                            .STATUS_ACCEPTED ||
                        it.status ==
                        CaregiverAssignment
                            .STATUS_ACTIVE
                }

        val schedules =
            mutableListOf<
                CaregiverAssignedSchedule
            >()

        for (assignment in assignments) {
            if (!assignment.canViewSchedule) {
                continue
            }

            try {
                val schedule =
                    getAssignmentSchedule(
                        assignment.id,
                    )

                schedules +=
                    CaregiverAssignedSchedule(
                        assignment =
                            assignment,
                        schedule =
                            schedule,
                    )
            } catch (
                exception:
                    CancellationException
            ) {
                throw exception
            } catch (
                _: Exception
            ) {
                // 특정 환자의 일정 조회에 실패해도
                // 나머지 환자 일정은 계속 표시한다.
            }
        }

        val sortedSchedules =
            schedules.sortedWith(
                compareBy<
                    CaregiverAssignedSchedule
                > {
                    it.assignment.patientName
                }.thenBy {
                    it.assignment.startDate
                },
            )

        return CaregiverAssignedScheduleLoadResult(
            schedules =
                sortedSchedules,
            assignedPatientCount =
                assignments
                    .map {
                        it.patientId
                    }
                    .distinct()
                    .size,
            missingScheduleCount =
                assignments.size -
                    schedules.size,
        )
    }

    suspend fun acceptAssignment(
        assignmentId: String,
    ): CaregiverAssignment {
        return caregiverApi
            .acceptAssignment(
                assignmentId,
            )
            .toDomain()
    }

    suspend fun rejectAssignment(
        assignmentId: String,
    ): CaregiverAssignment {
        return caregiverApi
            .rejectAssignment(
                assignmentId,
            )
            .toDomain()
    }

    suspend fun startAssignment(
        assignmentId: String,
    ): CaregiverAssignment {
        return caregiverApi
            .startAssignment(
                assignmentId,
            )
            .toDomain()
    }

    suspend fun requestCompletion(
        assignmentId: String,
    ): CaregiverAssignment {
        return caregiverApi
            .requestAssignmentCompletion(
                assignmentId =
                    assignmentId,
            )
            .toDomain()
    }
}

private fun CaregiverAssignmentDto.toDomain():
    CaregiverAssignment {
    return CaregiverAssignment(
        id = id,
        patientId = patientId,
        reportRevisionId =
            reportRevisionId,
        guardianId = guardianId,
        patientName =
            patientName
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "이름 미등록 환자",
        patientGender =
            patientGender,
        guardianName =
            guardianName
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },
        hourlyRate =
            hourlyRate.toPlainText(),
        startDate = startDate,
        endDate = endDate,
        workDays = workDays,
        dailyStartTime = dailyStartTime,
        dailyEndTime = dailyEndTime,
        dailyWorkMinutes = dailyWorkMinutes,
        status = status,
        memo =
            memo
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },
        requestedAt =
            requestedAt,

        approvedAt =
            approvedAt,

        cancelledAt =
            cancelledAt,

        caregiverCompletionRequestedAt =
            caregiverCompletionRequestedAt,

        completedAt =
            completedAt,
    )
}

private fun CaregiverAssignmentScheduleDto
    .toDomain():
    CaregiverAssignmentSchedule {
    return CaregiverAssignmentSchedule(
        assignmentId = assignmentId,
        patientId = patientId,
        patientName =
            patientName.ifBlank {
                "이름 미등록 환자"
            },
        reportRevisionId =
            reportRevisionId,
        assignmentStatus =
            assignmentStatus,
        startDate = startDate,
        endDate = endDate,
        approvedAt = approvedAt,
        days =
            result.weeklySchedule
                .map {
                    it.toDomain()
                },
    )
}

private fun CareScheduleDayDto.toDomain():
    CaregiverScheduleDay {
    return CaregiverScheduleDay(
        day =
            day
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "요일 미정",
        tasks =
            tasks.map {
                it.toDomain()
            },
    )
}

private fun CareScheduleTaskDto.toDomain():
    CaregiverScheduleTask {
    return CaregiverScheduleTask(
        time =
            time
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "시간 미정",
        category =
            category
                ?.trim()
                .orEmpty(),
        title =
            title
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "케어 항목",
        detail =
            detail
                ?.trim()
                .orEmpty(),
        reason =
            reason
                ?.trim()
                .orEmpty(),
        priority =
            priority
                ?.trim()
                .orEmpty(),
    )
}

private fun JsonElement?.toPlainText():
    String? {
    if (
        this == null ||
        this is JsonNull
    ) {
        return null
    }

    return (this as? JsonPrimitive)
        ?.content
        ?.trim()
        ?.takeIf {
            it.isNotBlank()
        }
}