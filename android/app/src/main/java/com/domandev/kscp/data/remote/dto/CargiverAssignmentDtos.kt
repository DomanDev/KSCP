package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

@Serializable
data class CaregiverAssignmentDto(
    val id: String,

    @SerialName("patient_id")
    val patientId: String,

    @SerialName("report_revision_id")
    val reportRevisionId: String? = null,

    @SerialName("guardian_id")
    val guardianId: String,

    @SerialName("caregiver_id")
    val caregiverId: String,

    @SerialName("patient_name")
    val patientName: String? = null,

    @SerialName("patient_gender")
    val patientGender: String? = null,

    @SerialName("guardian_name")
    val guardianName: String? = null,

    @SerialName("caregiver_name")
    val caregiverName: String? = null,

    @SerialName("hourly_rate")
    val hourlyRate: JsonElement? = null,

    @SerialName("start_date")
    val startDate: String,

    @SerialName("end_date")
    val endDate: String,

    @SerialName("work_days")
    val workDays:
        List<String> =
        emptyList(),

    @SerialName("daily_start_time")
    val dailyStartTime:
        String? = null,

    @SerialName("daily_end_time")
    val dailyEndTime:
        String? = null,

    @SerialName("daily_work_minutes")
    val dailyWorkMinutes:
        Int = 0,

    val status: String,

    val memo:
        String? = null,

    @SerialName("requested_by")
    val requestedBy: String? = null,

    @SerialName("approved_by")
    val approvedBy: String? = null,

    @SerialName("cancelled_by")
    val cancelledBy: String? = null,

    @SerialName("caregiver_completion_requested_by")
    val caregiverCompletionRequestedBy:
        String? = null,

    @SerialName("guardian_completed_by")
    val guardianCompletedBy:
        String? = null,

    @SerialName("requested_at")
    val requestedAt: String,

    @SerialName("approved_at")
    val approvedAt: String? = null,

    @SerialName("cancelled_at")
    val cancelledAt: String? = null,

    @SerialName("caregiver_completion_requested_at")
    val caregiverCompletionRequestedAt:
        String? = null,

    @SerialName("completed_at")
    val completedAt:
        String? = null,

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,
)