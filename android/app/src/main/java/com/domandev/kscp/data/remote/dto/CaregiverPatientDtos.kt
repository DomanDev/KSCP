package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

@Serializable
data class CaregiverAssignedPatientDto(
    @SerialName("assignment_id")
    val assignmentId: String,

    @SerialName("assignment_status")
    val assignmentStatus: String,

    @SerialName("assignment_start_date")
    val assignmentStartDate: String,

    @SerialName("assignment_end_date")
    val assignmentEndDate: String,

    @SerialName("hourly_rate")
    val hourlyRate: JsonElement? = null,

    @SerialName("assignment_memo")
    val assignmentMemo: String? = null,

    @SerialName("patient_id")
    val patientId: String,

    @SerialName("patient_name")
    val patientName: String,

    @SerialName("birth_date")
    val birthDate: String? = null,

    val gender: String? = null,
    val relation: String? = null,

    @SerialName("patient_phone")
    val patientPhone: String? = null,

    val diagnosis: String? = null,

    @SerialName("cognitive_status")
    val cognitiveStatus: String? = null,

    @SerialName("mobility_status")
    val mobilityStatus: String? = null,

    val address: String? = null,

    @SerialName("patient_memo")
    val patientMemo: String? = null,

    @SerialName("care_status")
    val careStatus: String,

    val profile: JsonObject =
        JsonObject(
            emptyMap(),
        ),

    @SerialName("guardian_id")
    val guardianId: String,

    @SerialName("guardian_name")
    val guardianName: String? = null,

    @SerialName("guardian_phone")
    val guardianPhone: String? = null,
)

@Serializable
data class CaregiverSurveySummaryDto(
    @SerialName("patient_id")
    val patientId: String,

    @SerialName("patient_name")
    val patientName: String,

    @SerialName("survey_response_id")
    val surveyResponseId: String,

    @SerialName("submitted_at")
    val submittedAt: String? = null,

    val sections:
        List<CaregiverSurveySummarySectionDto> =
        emptyList(),
)

@Serializable
data class CaregiverSurveySummarySectionDto(
    val title: String,

    val items:
        List<CaregiverSurveySummaryItemDto> =
        emptyList(),
)

@Serializable
data class CaregiverSurveySummaryItemDto(
    val key: String,
    val label: String,
    val value: String,
)