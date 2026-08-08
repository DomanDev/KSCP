package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.GuardianApi
import com.domandev.kscp.data.remote.dto.GuardianPatientCreateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianPatientDto
import kotlinx.serialization.json.JsonObject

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

class GuardianPatientRepository(
    private val guardianApi:
        GuardianApi,
) {

    suspend fun getPatients():
        List<GuardianPatient> {
        return guardianApi
            .getMyPatients()
            .map {
                patient ->
                patient.toDomain()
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