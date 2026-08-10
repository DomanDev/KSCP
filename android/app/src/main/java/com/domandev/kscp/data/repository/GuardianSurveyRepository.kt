package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.GuardianApi
import com.domandev.kscp.data.remote.dto.GuardianPatientSurveyDetailDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyQuestionDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseCreateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseDto
import com.domandev.kscp.data.remote.dto.GuardianPatientDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyPatientUpdateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyUpdateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianAiRequestDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseSummaryDto
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import retrofit2.HttpException


enum class GuardianSurveyQuestionType {
    TEXT,
    TEXTAREA,
    NUMBER,
    SINGLE_CHOICE,
    MULTIPLE_CHOICE,
    BOOLEAN,
    DATE,
    UNSUPPORTED,
}

data class GuardianSurveyQuestion(
    val id: String,
    val key: String,
    val text: String,
    val type:
        GuardianSurveyQuestionType,
    val choices: List<String>,
    val isRequired: Boolean,
    val displayOrder: Int,
)

data class GuardianSurvey(
    val id: String,
    val title: String,
    val description: String?,
    val version: Int,
    val questions:
        List<GuardianSurveyQuestion>,
)

data class GuardianSurveyResponse(
    val id: String,
    val surveyId: String,
    val patientId: String,
    val status: String,
    val submittedAt: String?,
    val answers: JsonObject,
)

data class GuardianPatientSurveyDetail(
    val patient: GuardianPatient,
    val response:
        GuardianSurveyResponse,
    val canEdit: Boolean,
    val editBlockReason: String?,
)

data class GuardianSurveyResponseSummary(
    val id: String,
    val surveyId: String,
    val patientId: String,
    val status: String,
    val submittedAt: String?,
    val createdAt: String,
    val updatedAt: String,
)

data class GuardianAiRequest(
    val id: String,
    val surveyResponseId: String,
    val aiReportId: String,
    val status: String,
    val approvedBy: String?,
    val approvedAt: String?,
    val createdAt: String,
)

data class GuardianSurveyUpdateInput(
    val responseId: String,

    val name: String,

    val birthDate: String,

    val gender: String,

    val relation: String,

    val diagnosis: String?,

    val cognitiveStatus: String,

    val mobilityStatus: String,

    val address: String,

    val memo: String?,

    val profile: JsonObject,

    val answers: JsonObject,
)

class GuardianSurveyRepository(
    private val guardianApi:
        GuardianApi,
) {
        suspend fun getPatient(
            patientId: String,
        ): GuardianPatient {
            return guardianApi
                .getMyPatient(
                    patientId = patientId,
                )
                .toGuardianPatient()
        }

        suspend fun updatePatientSurveyProfile(
            patientId: String,
            cognitiveStatus: String,
            mobilityStatus: String,
            profile: JsonObject,
        ): GuardianPatient {
            val request =
                buildJsonObject {
                    put(
                        "cognitive_status",
                        cognitiveStatus,
                    )

                    put(
                        "mobility_status",
                        mobilityStatus,
                    )

                    put(
                        "profile",
                        profile,
                    )
                }

            return guardianApi
                .updatePatient(
                    patientId = patientId,
                    request = request,
                )
                .toGuardianPatient()
        }

    suspend fun getActiveSurvey():
        GuardianSurvey {
        return guardianApi
            .getActiveSurvey()
            .toDomain()
    }

    suspend fun getSurveyOrNull(
        surveyId: String,
    ): GuardianSurvey? {
        return try {
            guardianApi
                .getSurvey(
                    surveyId = surveyId,
                )
                .toDomain()
        } catch (
            exception: HttpException
        ) {
            if (exception.code() == 404) {
                null
            } else {
                throw exception
            }
        }
    }

    suspend fun getPatientSurveyOrNull(
        patientId: String,
    ): GuardianPatientSurveyDetail? {
        return try {
            guardianApi
                .getPatientSurvey(
                    patientId = patientId,
                )
                .toDomain()
        } catch (
            exception: HttpException
        ) {
            if (exception.code() == 404) {
                null
            } else {
                throw exception
            }
        }
    }

    suspend fun submitSurvey(
        surveyId: String,
        patientId: String,
        answers: JsonObject,
    ): GuardianSurveyResponse {
        return guardianApi
            .submitSurveyResponse(
                GuardianSurveyResponseCreateRequestDto(
                    surveyId = surveyId,
                    patientId = patientId,
                    answers = answers,
                ),
            )
            .toDomain()
    }

    suspend fun updateSurvey(
        input:
            GuardianSurveyUpdateInput,
    ): GuardianPatientSurveyDetail {
        return guardianApi
            .updatePatientSurvey(
                responseId =
                    input.responseId,

                request =
                    GuardianSurveyUpdateRequestDto(
                        patient =
                            GuardianSurveyPatientUpdateRequestDto(
                                name =
                                    input.name.trim(),

                                birthDate =
                                    input.birthDate,

                                gender =
                                    input.gender,

                                relation =
                                    input.relation,

                                diagnosis =
                                    input.diagnosis
                                        ?.trim()
                                        ?.takeIf {
                                            it.isNotBlank()
                                        },

                                cognitiveStatus =
                                    input.cognitiveStatus,

                                mobilityStatus =
                                    input.mobilityStatus,

                                address =
                                    input.address.trim(),

                                memo =
                                    input.memo
                                        ?.trim()
                                        ?.takeIf {
                                            it.isNotBlank()
                                        },

                                profile =
                                    input.profile,
                            ),

                        answers =
                            input.answers,
                    ),
            )
            .toDomain()
    }

    suspend fun getMySurveyResponseSummaries():
        List<GuardianSurveyResponseSummary> {
        return guardianApi
            .getMySurveyResponseSummaries()
            .map {
                it.toDomain()
            }
    }

    suspend fun getMyAiRequests():
        List<GuardianAiRequest> {
        return guardianApi
            .getMyAiRequests()
            .map {
                it.toDomain()
            }
    }

    suspend fun requestAiSchedule(
        responseId: String,
    ): GuardianAiRequest {
        return guardianApi
            .requestAiSchedule(
                responseId =
                    responseId,
            )
            .toDomain()
    }

}

private fun GuardianSurveyDto.toDomain():
    GuardianSurvey {
    return GuardianSurvey(
        id = id,
        title = title,
        description = description,
        version = version,
        questions =
            questions
                .sortedBy {
                    it.displayOrder
                }
                .map {
                    it.toDomain()
                },
    )
}

private fun GuardianSurveyQuestionDto.toDomain():
    GuardianSurveyQuestion {
    return GuardianSurveyQuestion(
        id = id,
        key = questionKey,
        text = questionText,
        type =
            questionType
                .toQuestionType(),
        choices =
            options.toChoices(),
        isRequired =
            isRequired,
        displayOrder =
            displayOrder,
    )
}

private fun GuardianSurveyResponseDto.toDomain():
    GuardianSurveyResponse {
    return GuardianSurveyResponse(
        id = id,
        surveyId = surveyId,
        patientId = patientId,
        status = status,
        submittedAt = submittedAt,
        answers = answers,
    )
}

private fun GuardianPatientSurveyDetailDto.toDomain():
    GuardianPatientSurveyDetail {
    return GuardianPatientSurveyDetail(
        patient =
            patient.toGuardianPatient(),
        response =
            surveyResponse.toDomain(),
        canEdit =
            canEdit,
        editBlockReason =
            editBlockReason,
    )
}

private fun GuardianPatientDto.toGuardianPatient():
    GuardianPatient {
    return GuardianPatient(
        id = id,
        guardianId = guardianId,
        name = name,
        birthDate = birthDate,
        gender = gender,
        relation = relation,
        phone = phone,
        diagnosis = diagnosis,
        cognitiveStatus =
            cognitiveStatus,
        mobilityStatus =
            mobilityStatus,
        address = address,
        memo = memo,
        careStatus = careStatus,
        profile = profile,
        createdAt = createdAt,
        updatedAt = updatedAt,
    )
}

private fun String.toQuestionType():
    GuardianSurveyQuestionType {
    return when (this) {
        "TEXT" ->
            GuardianSurveyQuestionType.TEXT

        "TEXTAREA" ->
            GuardianSurveyQuestionType.TEXTAREA

        "NUMBER" ->
            GuardianSurveyQuestionType.NUMBER

        "SINGLE_CHOICE" ->
            GuardianSurveyQuestionType
                .SINGLE_CHOICE

        "MULTIPLE_CHOICE" ->
            GuardianSurveyQuestionType
                .MULTIPLE_CHOICE

        "BOOLEAN" ->
            GuardianSurveyQuestionType.BOOLEAN

        "DATE" ->
            GuardianSurveyQuestionType.DATE

        else ->
            GuardianSurveyQuestionType
                .UNSUPPORTED
    }
}

private fun JsonElement?.toChoices():
    List<String> {
    return when (this) {
        is JsonObject ->
            (
                this["choices"]
                    as? JsonArray
            )
                ?.mapNotNull {
                    element ->
                    (
                        element
                            as? JsonPrimitive
                    )
                        ?.content
                }
                .orEmpty()

        is JsonArray ->
            mapNotNull {
                element ->
                (
                    element
                        as? JsonPrimitive
                )
                    ?.content
            }

        else ->
            emptyList()
    }
}

private fun GuardianSurveyResponseSummaryDto
    .toDomain():
    GuardianSurveyResponseSummary {
    return GuardianSurveyResponseSummary(
        id = id,
        surveyId = surveyId,
        patientId = patientId,
        status = status,
        submittedAt = submittedAt,
        createdAt = createdAt,
        updatedAt = updatedAt,
    )
}

private fun GuardianAiRequestDto
    .toDomain():
    GuardianAiRequest {
    return GuardianAiRequest(
        id = id,
        surveyResponseId =
            surveyResponseId,
        aiReportId =
            aiReportId,
        status = status,
        approvedBy =
            approvedBy,
        approvedAt =
            approvedAt,
        createdAt =
            createdAt,
    )
}