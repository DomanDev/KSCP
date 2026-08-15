package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.CaregiverApi
import com.domandev.kscp.data.remote.dto.CareScheduleDayDto
import com.domandev.kscp.data.remote.dto.CareScheduleTaskDto
import com.domandev.kscp.data.remote.dto.CareScheduleVipPlanDto
import com.domandev.kscp.data.remote.dto.CaregiverAssignmentDto
import com.domandev.kscp.data.remote.dto.CaregiverAssignmentScheduleDto
import com.domandev.kscp.data.remote.dto.GuardianCompletedCareHistoryDto as CaregiverCompletedCareHistoryDto
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.coroutines.CancellationException
import kotlinx.serialization.json.JsonObject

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

    val canViewPatientDetail: Boolean
        get() =
            status in
                PATIENT_DETAIL_VISIBLE_STATUSES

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

        private val PATIENT_DETAIL_VISIBLE_STATUSES =
            setOf(
                STATUS_ACCEPTED,
                STATUS_ACTIVE,
            )

        private val SCHEDULE_VISIBLE_STATUSES =
            setOf(
                STATUS_REQUESTED,
                STATUS_ACCEPTED,
                STATUS_ACTIVE,
                STATUS_COMPLETED,
            )
    }
}

data class CaregiverCarePlanVipPlan(
    val title:
        String?,

    val subtitle:
        String?,

    val clinicalPurpose:
        List<String> =
        emptyList(),

    val behavioralInterventions:
        List<String> =
        emptyList(),

    val environmentalSafetyGuides:
        List<String> =
        emptyList(),
)

data class CaregiverAssignmentSchedule(
    val assignmentId: String,
    val patientId: String,
    val patientName: String,
    val reportRevisionId: String,
    val assignmentStatus: String,
    val startDate: String,
    val endDate: String,
    val approvedAt: String?,
    val vipPlan: CaregiverCarePlanVipPlan? =
    null,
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

data class CaregiverCompletedCareReview(
    val rating:
        Int,

    val comment:
        String?,

    val createdAt:
        String,
)

data class CaregiverCompletedCareRecord(
    val id:
        String,

    val careDate:
        String,

    val workMinutes:
        Int,

    val nightMinutes:
        Int,

    val holidayMinutes:
        Int,

    val checklist:
        JsonObject,

    val scheduleChecklist:
        JsonObject,

    val observation:
        JsonObject,

    val meals:
        JsonObject,

    val bowelSleep:
        JsonObject,

    val handover:
        JsonObject,

    val riskLevel:
        String,

    val riskCategory:
        String?,

    val createdAt:
        String,

    val updatedAt:
        String,
)

data class CaregiverCompletedCareHistory(
    val assignmentId:
        String,

    val patientId:
        String,

    val caregiverId:
        String,

    val patientName:
        String,

    val caregiverName:
        String,

    val startDate:
        String,

    val endDate:
        String,

    val hourlyRate:
        String?,

    val assignmentMemo:
        String?,

    val completedAt:
        String?,

    val review:
        CaregiverCompletedCareReview?,

    val careRecords:
        List<CaregiverCompletedCareRecord>,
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

    suspend fun getCompletedCareHistory(
        assignmentId:
            String,
    ): CaregiverCompletedCareHistory {

        return caregiverApi
            .getCompletedCareHistory(
                assignmentId =
                    assignmentId,
            )
            .toCompletedCareHistoryDomain()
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

private fun CaregiverCompletedCareHistoryDto
    .toCompletedCareHistoryDomain():
    CaregiverCompletedCareHistory {

    return CaregiverCompletedCareHistory(
        assignmentId =
            assignmentId,

        patientId =
            patientId,

        caregiverId =
            caregiverId,

        patientName =
            patientName,

        caregiverName =
            caregiverName,

        startDate =
            startDate,

        endDate =
            endDate,

        hourlyRate =
            hourlyRate
                .toPlainText(),

        assignmentMemo =
            assignmentMemo
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },

        completedAt =
            completedAt,

        review =
            review
                ?.let {
                    row ->

                    CaregiverCompletedCareReview(
                        rating =
                            row.rating,

                        comment =
                            row.comment
                                ?.trim()
                                ?.takeIf {
                                    it.isNotBlank()
                                },

                        createdAt =
                            row.createdAt,
                    )
                },

        careRecords =
            careRecords
                .map {
                    row ->

                    CaregiverCompletedCareRecord(
                        id =
                            row.id,

                        careDate =
                            row.careDate,

                        workMinutes =
                            row.workMinutes,

                        nightMinutes =
                            row.nightMinutes,

                        holidayMinutes =
                            row.holidayMinutes,

                        checklist =
                            row.checklist,

                        scheduleChecklist =
                            row.scheduleChecklist,

                        observation =
                            row.observation,

                        meals =
                            row.meals,

                        bowelSleep =
                            row.bowelSleep,

                        handover =
                            row.handover,

                        riskLevel =
                            row.riskLevel,

                        riskCategory =
                            row.riskCategory,

                        createdAt =
                            row.createdAt,

                        updatedAt =
                            row.updatedAt,
                    )
                },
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
        vipPlan =
            result.vipPlan
                ?.toDomain(),
        days =
            result.weeklySchedule
                .map {
                    it.toDomain()
                },
    )
}

private fun CareScheduleVipPlanDto
    .toDomain():
    CaregiverCarePlanVipPlan {

    return CaregiverCarePlanVipPlan(
        title =
            title
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },

        subtitle =
            subtitle
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },

        clinicalPurpose =
            clinicalPurpose,

        behavioralInterventions =
            behavioralInterventions,

        environmentalSafetyGuides =
            environmentalSafetyGuides,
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