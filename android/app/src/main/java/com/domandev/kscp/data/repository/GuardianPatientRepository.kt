package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.GuardianApi
import com.domandev.kscp.data.remote.dto.GuardianPatientCreateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianPatientDto
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import com.domandev.kscp.data.remote.dto.GuardianPatientRegistrationDraftDto
import com.domandev.kscp.data.remote.dto.GuardianPatientRegistrationDraftUpsertDto
import kotlinx.serialization.json.contentOrNull
import retrofit2.HttpException

data class GuardianPatient(
    val id: String,
    val guardianId: String,
    val name: String,
    val birthDate: String?,
    val gender: String?,
    val relation: String?,
    val phone: String?,
    val diagnosis: String?,
    val cognitiveStatus: String?,
    val mobilityStatus: String?,
    val address: String?,
    val memo: String?,
    val careStatus: String,
    val profile: JsonObject,
    val createdAt: String,
    val updatedAt: String,
)

data class GuardianPatientCreateInput(
    val name: String,
    val birthDate: String?,
    val gender: String?,
    val relation: String?,
    val phone: String?,
    val diagnosis: String?,
    val cognitiveStatus: String?,
    val mobilityStatus: String?,
    val address: String?,
    val memo: String?,
    val profile:
            JsonObject =
            JsonObject(
                emptyMap(),
            ),
)

data class GuardianPatientUpdateInput(
    val name:
        String,
    val birthDate:
        String?,
    val gender:
        String?,
    val relation:
        String?,
    val phone:
        String?,
    val diagnosis:
        String?,
    val address:
        String?,
    val memo:
        String?,
    val currentProfile:
        JsonObject,
)

data class GuardianPatientRegistrationDraftInput(
    val formData:
        JsonObject,

    val currentStep:
        Int,
)

data class GuardianPatientRegistrationDraft(
    val formData:
        JsonObject,

    val currentStep:
        Int,

    val updatedAt:
        String,
)

class GuardianPatientRepository(
    private val guardianApi:
        GuardianApi,
) {

    suspend fun getPatients():
        List<GuardianPatient> {
        return guardianApi
            .getMyPatients()
            .map {
                it.toDomain()
            }
    }

    suspend fun getPatient(
        patientId: String,
    ): GuardianPatient {
        return guardianApi
            .getMyPatient(
                patientId = patientId,
            )
            .toDomain()
    }

    suspend fun createPatient(
        input:
            GuardianPatientCreateInput,
    ): GuardianPatient {
        return guardianApi
            .createPatient(
                GuardianPatientCreateRequestDto(
                    name =
                        input.name.trim(),
                    birthDate =
                        input.birthDate
                            .normalizedOrNull(),
                    gender =
                        input.gender
                            .normalizedOrNull(),
                    relation =
                        input.relation
                            .normalizedOrNull(),
                    phone =
                        input.phone
                            .normalizedOrNull(),
                    diagnosis =
                        input.diagnosis
                            .normalizedOrNull(),
                    cognitiveStatus =
                        input.cognitiveStatus
                            .normalizedOrNull(),
                    mobilityStatus =
                        input.mobilityStatus
                            .normalizedOrNull(),
                    address =
                        input.address
                            .normalizedOrNull(),
                    memo =
                        input.memo
                            .normalizedOrNull(),
                    profile =
                        input.profile,
                ),
            )
            .toDomain()
    }

    suspend fun updatePatient(
        patientId: String,
        input:
            GuardianPatientUpdateInput,
    ): GuardianPatient {
        val request =
            buildJsonObject {
                put(
                    "name",
                    JsonPrimitive(
                        input.name.trim(),
                    ),
                )

                putNullableString(
                    key = "birth_date",
                    value = input.birthDate,
                )

                putNullableString(
                    key = "gender",
                    value = input.gender,
                )

                putNullableString(
                    key = "relation",
                    value = input.relation,
                )

                putNullableString(
                    key = "phone",
                    value = input.phone,
                )

                putNullableString(
                    key = "diagnosis",
                    value = input.diagnosis,
                )
                putNullableString(
                    key = "address",
                    value = input.address,
                )

                putNullableString(
                    key = "memo",
                    value = input.memo,
                )
                put(
                    "profile",
                    input.toUpdatedBasicProfile(),
                )
                
            }

        return guardianApi
            .updatePatient(
                patientId = patientId,
                request = request,
            )
            .toDomain()
    }

    suspend fun deletePatient(
        patientId: String,
    ) {
        guardianApi.deletePatient(
            patientId = patientId,
        )
    }

    suspend fun getRegistrationDraft():
        GuardianPatientRegistrationDraft? {
        return try {
            guardianApi
                .getPatientRegistrationDraft()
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

    suspend fun saveRegistrationDraft(
        input:
            GuardianPatientRegistrationDraftInput,
    ): GuardianPatientRegistrationDraft {

        return guardianApi
            .savePatientRegistrationDraft(
                GuardianPatientRegistrationDraftUpsertDto(
                    surveyId =
                        null,

                    formData =
                        input.formData,

                    currentStep =
                        input.currentStep
                            .coerceAtLeast(
                                0,
                            ),
                ),
            )
            .toDomain()
    }

    suspend fun deleteRegistrationDraft() {
        try {
            guardianApi
                .deletePatientRegistrationDraft()
        } catch (
            exception: HttpException
        ) {
            if (exception.code() != 404) {
                throw exception
            }
        }
    }
    
}

private fun GuardianPatientDto.toDomain():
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

private fun GuardianPatientUpdateInput
    .toUpdatedBasicProfile():
    JsonObject {

    return buildJsonObject {
        currentProfile.forEach {
            (
                key,
                value,
            ) ->

            put(
                key,
                value,
            )
        }

        put(
            "name",
            JsonPrimitive(
                name.trim(),
            ),
        )

        put(
            "birthDate",
            JsonPrimitive(
                birthDate
                    ?.trim()
                    .orEmpty(),
            ),
        )

        put(
            "gender",
            JsonPrimitive(
                gender
                    ?.trim()
                    .orEmpty(),
            ),
        )

        put(
            "relation",
            JsonPrimitive(
                relation
                    ?.trim()
                    .orEmpty(),
            ),
        )

        put(
            "phone",
            JsonPrimitive(
                phone
                    ?.trim()
                    .orEmpty(),
            ),
        )

        put(
            "diagnosis",
            JsonPrimitive(
                diagnosis
                    ?.trim()
                    .orEmpty(),
            ),
        )

        put(
            "address",
            JsonPrimitive(
                address
                    ?.trim()
                    .orEmpty(),
            ),
        )

        put(
            "specialNote",
            JsonPrimitive(
                memo
                    ?.trim()
                    .orEmpty(),
            ),
        )
    }
}

private fun String?
    .normalizedOrNull():
    String? {
    return this
        ?.trim()
        ?.takeIf {
            it.isNotBlank()
        }
}

private fun kotlinx.serialization.json.JsonObjectBuilder
    .putNullableString(
        key: String,
        value: String?,
    ) {
    val normalized =
        value.normalizedOrNull()

    put(
        key,
        if (normalized == null) {
            JsonNull
        } else {
            JsonPrimitive(normalized)
        },
    )
}

private fun GuardianPatientRegistrationDraftDto
    .toDomain():
    GuardianPatientRegistrationDraft {

    return GuardianPatientRegistrationDraft(
        formData =
            formData,

        currentStep =
            currentStep,

        updatedAt =
            updatedAt,
    )
}
