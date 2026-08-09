package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

@Serializable
data class GuardianPatientDto(
    val id: String,

    @SerialName("guardian_id")
    val guardianId: String,

    val name: String,

    @SerialName("birth_date")
    val birthDate: String? = null,

    val gender: String? = null,
    val relation: String? = null,
    val phone: String? = null,
    val diagnosis: String? = null,

    @SerialName("cognitive_status")
    val cognitiveStatus: String? = null,

    @SerialName("mobility_status")
    val mobilityStatus: String? = null,

    val address: String? = null,
    val memo: String? = null,

    @SerialName("care_status")
    val careStatus: String,

    val profile: JsonObject =
        JsonObject(
            emptyMap(),
        ),

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,
)

@Serializable
data class GuardianPatientCreateRequestDto(
    val name: String,

    @SerialName("birth_date")
    val birthDate: String? = null,

    val gender: String? = null,
    val relation: String? = null,
    val phone: String? = null,
    val diagnosis: String? = null,

    @SerialName("cognitive_status")
    val cognitiveStatus: String? = null,

    @SerialName("mobility_status")
    val mobilityStatus: String? = null,

    val address: String? = null,
    val memo: String? = null,

    val profile: JsonObject =
        JsonObject(
            emptyMap(),
        ),
)

@Serializable
data class GuardianPatientRegistrationDraftUpsertDto(
    @SerialName("survey_id")
    val surveyId: String? = null,

    @SerialName("form_data")
    val formData: JsonObject,

    @SerialName("current_step")
    val currentStep: Int = 0,
)

@Serializable
data class GuardianPatientRegistrationDraftDto(
    val id: String,

    @SerialName("guardian_id")
    val guardianId: String,

    @SerialName("survey_id")
    val surveyId: String? = null,

    @SerialName("form_data")
    val formData: JsonObject,

    @SerialName("current_step")
    val currentStep: Int,

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,
)