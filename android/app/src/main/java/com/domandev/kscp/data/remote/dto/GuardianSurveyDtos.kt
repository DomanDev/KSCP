package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

@Serializable
data class GuardianSurveyQuestionDto(
    val id: String,

    @SerialName("survey_id")
    val surveyId: String,

    @SerialName("question_key")
    val questionKey: String,

    @SerialName("question_text")
    val questionText: String,

    @SerialName("question_type")
    val questionType: String,

    val options: JsonElement? = null,

    @SerialName("is_required")
    val isRequired: Boolean,

    @SerialName("display_order")
    val displayOrder: Int,

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,
)

@Serializable
data class GuardianSurveyDto(
    val id: String,
    val title: String,
    val description: String? = null,
    val version: Int,

    @SerialName("is_active")
    val isActive: Boolean,

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,

    val questions:
        List<GuardianSurveyQuestionDto> =
        emptyList(),
)

@Serializable
data class GuardianSurveyResponseDto(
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

    val answers: JsonObject,
)

@Serializable
data class GuardianPatientSurveyDetailDto(
    val patient:
        GuardianPatientDto,

    @SerialName("survey_response")
    val surveyResponse:
        GuardianSurveyResponseDto,

    @SerialName("can_edit")
    val canEdit: Boolean,

    @SerialName("edit_block_reason")
    val editBlockReason:
        String? = null,
)

@Serializable
data class GuardianSurveyResponseCreateRequestDto(
    @SerialName("survey_id")
    val surveyId: String,

    @SerialName("patient_id")
    val patientId: String,

    val answers: JsonObject,
)


@Serializable
data class GuardianSurveyPatientUpdateRequestDto(
    val name: String,

    @SerialName("birth_date")
    val birthDate: String,

    val gender: String,

    val relation: String,

    val diagnosis: String? = null,

    @SerialName("cognitive_status")
    val cognitiveStatus: String,

    @SerialName("mobility_status")
    val mobilityStatus: String,

    val address: String,

    val memo: String? = null,

    val profile: JsonObject,
)

@Serializable
data class GuardianSurveyUpdateRequestDto(
    val patient:
        GuardianSurveyPatientUpdateRequestDto,

    val answers:
        JsonObject,
)