package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

@Serializable
data class GuardianSurveyResponseSummaryDto(
    val id: String,

    @SerialName("user_id")
    val userId: String,

    @SerialName("survey_id")
    val surveyId: String,

    @SerialName("patient_id")
    val patientId: String,

    val status: String,

    @SerialName("submitted_at")
    val submittedAt: String? = null,

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,
)

@Serializable
data class GuardianAiRequestCreateDto(
    @SerialName("schedule_type_ids")
    val scheduleTypeIds:
        List<String>,
)

@Serializable
data class GuardianAiRequestDto(
    val id: String,

    @SerialName("user_id")
    val userId: String,

    @SerialName("survey_response_id")
    val surveyResponseId: String,

    @SerialName("ai_report_id")
    val aiReportId: String,

    val status: String,

    @SerialName("schedule_type_ids")
    val scheduleTypeIds:
        List<String> =
        emptyList(),

    @SerialName("approved_by")
    val approvedBy: String? = null,

    @SerialName("approved_at")
    val approvedAt: String? = null,

    @SerialName("created_at")
    val createdAt: String,
)

@Serializable
data class GuardianAiResultDto(
    val id: String,

    @SerialName("patient_id")
    val patientId: String? = null,

    @SerialName("patient_name")
    val patientName: String? = null,

    @SerialName("survey_response_id")
    val surveyResponseId: String,

    @SerialName("ai_report_id")
    val aiReportId: String,

    val result:
        JsonObject =
        JsonObject(
            emptyMap(),
        ),

    @SerialName("approved_at")
    val approvedAt: String? = null,

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,
)