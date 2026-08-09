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
)

data class GuardianPatientUpdateInput(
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
)

data class GuardianPatientRegistrationDraftInput(
    val name: String,
    val birthDate: String,
    val gender: String,
    val relation: String,
    val phone: String,
    val diagnosis: String,
    val cognitiveStatus: String,
    val mobilityStatus: String,
    val address: String,
    val memo: String,
)

data class GuardianPatientRegistrationDraft(
    val name: String,
    val birthDate: String,
    val gender: String,
    val relation: String,
    val phone: String,
    val diagnosis: String,
    val cognitiveStatus: String,
    val mobilityStatus: String,
    val address: String,
    val memo: String,
    val updatedAt: String,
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
                    key = "cognitive_status",
                    value =
                        input.cognitiveStatus,
                )

                putNullableString(
                    key = "mobility_status",
                    value =
                        input.mobilityStatus,
                )

                putNullableString(
                    key = "address",
                    value = input.address,
                )

                putNullableString(
                    key = "memo",
                    value = input.memo,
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
        val formData =
            buildJsonObject {
                put(
                    "name",
                    input.name,
                )

                put(
                    "birth_date",
                    input.birthDate,
                )

                put(
                    "gender",
                    input.gender,
                )

                put(
                    "relation",
                    input.relation,
                )

                put(
                    "phone",
                    input.phone,
                )

                put(
                    "diagnosis",
                    input.diagnosis,
                )

                put(
                    "cognitive_status",
                    input.cognitiveStatus,
                )

                put(
                    "mobility_status",
                    input.mobilityStatus,
                )

                put(
                    "address",
                    input.address,
                )

                put(
                    "memo",
                    input.memo,
                )
            }

        return guardianApi
            .savePatientRegistrationDraft(
                GuardianPatientRegistrationDraftUpsertDto(
                    surveyId = null,
                    formData = formData,
                    currentStep = 0,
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
        name =
            formData.stringValue(
                "name",
            ),
        birthDate =
            formData.stringValue(
                "birth_date",
            ),
        gender =
            formData.stringValue(
                "gender",
            ),
        relation =
            formData.stringValue(
                "relation",
            ),
        phone =
            formData.stringValue(
                "phone",
            ),
        diagnosis =
            formData.stringValue(
                "diagnosis",
            ),
        cognitiveStatus =
            formData.stringValue(
                "cognitive_status",
            ),
        mobilityStatus =
            formData.stringValue(
                "mobility_status",
            ),
        address =
            formData.stringValue(
                "address",
            ),
        memo =
            formData.stringValue(
                "memo",
            ),
        updatedAt =
            updatedAt,
    )
}

private fun JsonObject.stringValue(
    key: String,
): String {
    return (
        this[key] as? JsonPrimitive
    )
        ?.contentOrNull
        .orEmpty()
}