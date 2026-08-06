package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class CaregiverAssignmentScheduleDto(
    @SerialName("assignment_id")
    val assignmentId: String,

    @SerialName("patient_id")
    val patientId: String,

    @SerialName("patient_name")
    val patientName: String,

    @SerialName("report_revision_id")
    val reportRevisionId: String,

    @SerialName("assignment_status")
    val assignmentStatus: String,

    @SerialName("start_date")
    val startDate: String,

    @SerialName("end_date")
    val endDate: String,

    val result: CareScheduleResultDto,

    @SerialName("approved_at")
    val approvedAt: String? = null,
)

@Serializable
data class CareScheduleResultDto(
    val format: String? = null,

    @SerialName("weeklySchedule")
    val weeklySchedule:
        List<CareScheduleDayDto> =
        emptyList(),

    @SerialName("vipPlan")
    val vipPlan:
        CareScheduleVipPlanDto? = null,
)

@Serializable
data class CareScheduleDayDto(
    val day: String? = null,

    val tasks:
        List<CareScheduleTaskDto> =
        emptyList(),
)

@Serializable
data class CareScheduleTaskDto(
    val time: String? = null,
    val category: String? = null,
    val title: String? = null,
    val detail: String? = null,
    val reason: String? = null,
    val priority: String? = null,
)

@Serializable
data class CareScheduleVipPlanDto(
    val title: String? = null,
    val subtitle: String? = null,

    @SerialName("clinicalPurpose")
    val clinicalPurpose:
        List<String> = emptyList(),

    @SerialName("behavioralInterventions")
    val behavioralInterventions:
        List<String> = emptyList(),

    @SerialName("environmentalSafetyGuides")
    val environmentalSafetyGuides:
        List<String> = emptyList(),
)