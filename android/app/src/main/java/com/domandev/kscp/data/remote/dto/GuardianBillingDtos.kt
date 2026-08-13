package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

@Serializable
data class GuardianBillingCostPreviewDto(
    val id:
        String,

    @SerialName("assignment_id")
    val assignmentId:
        String,

    @SerialName("patient_id")
    val patientId:
        String,

    @SerialName("caregiver_id")
    val caregiverId:
        String,

    @SerialName("patient_name")
    val patientName:
        String,

    @SerialName("caregiver_name")
    val caregiverName:
        String,

    @SerialName("hourly_rate")
    val hourlyRate:
        JsonElement? = null,

    @SerialName("start_date")
    val startDate:
        String,

    @SerialName("end_date")
    val endDate:
        String,

    val status:
        String,

    val memo:
        String? = null,

    @SerialName("care_record_count")
    val careRecordCount:
        Int = 0,

    @SerialName("recorded_minutes")
    val recordedMinutes:
        Int? = null,

    @SerialName("needs_manual_hours")
    val needsManualHours:
        Boolean = false,

    @SerialName("created_at")
    val createdAt:
        String,

    @SerialName("updated_at")
    val updatedAt:
        String,
)