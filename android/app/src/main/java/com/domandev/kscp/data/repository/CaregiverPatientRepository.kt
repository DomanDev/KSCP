package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.CaregiverApi
import com.domandev.kscp.data.remote.dto.CaregiverAssignedPatientDto
import com.domandev.kscp.data.remote.dto.CaregiverSurveySummaryDto
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

data class CaregiverAssignedPatient(
    val assignmentId: String,
    val assignmentStatus: String,
    val assignmentStartDate: String,
    val assignmentEndDate: String,
    val hourlyRate: String?,
    val assignmentMemo: String?,

    val patientId: String,
    val patientName: String,
    val birthDate: String?,
    val gender: String?,
    val relation: String?,
    val patientPhone: String?,
    val diagnosis: String?,
    val cognitiveStatus: String?,
    val mobilityStatus: String?,
    val address: String?,
    val patientMemo: String?,
    val careStatus: String,

    val guardianId: String,
    val guardianName: String?,
    val guardianPhone: String?,
)

data class CaregiverSurveySummary(
    val patientId: String,
    val patientName: String,
    val surveyResponseId: String,
    val submittedAt: String?,
    val sections:
        List<CaregiverSurveySummarySection>,
)

data class CaregiverSurveySummarySection(
    val title: String,
    val items:
        List<CaregiverSurveySummaryItem>,
)

data class CaregiverSurveySummaryItem(
    val key: String,
    val label: String,
    val value: String,
)

class CaregiverPatientRepository(
    private val caregiverApi:
        CaregiverApi,
) {

    suspend fun getAssignedPatients():
        List<CaregiverAssignedPatient> {
        return caregiverApi
            .getAssignedPatients()
            .map {
                it.toDomain()
            }
    }

    suspend fun getAssignedPatient(
        patientId: String,
    ): CaregiverAssignedPatient {
        return caregiverApi
            .getAssignedPatient(
                patientId,
            )
            .toDomain()
    }

    suspend fun getSurveySummary(
        patientId: String,
    ): CaregiverSurveySummary {
        return caregiverApi
            .getAssignedPatientSurveySummary(
                patientId,
            )
            .toDomain()
    }
}

private fun CaregiverAssignedPatientDto
    .toDomain():
    CaregiverAssignedPatient {
    return CaregiverAssignedPatient(
        assignmentId =
            assignmentId,
        assignmentStatus =
            assignmentStatus,
        assignmentStartDate =
            assignmentStartDate,
        assignmentEndDate =
            assignmentEndDate,
        hourlyRate =
            hourlyRate
                .toDisplayText(),
        assignmentMemo =
            assignmentMemo,

        patientId =
            patientId,
        patientName =
            patientName,
        birthDate =
            birthDate,
        gender =
            gender,
        relation =
            relation,
        patientPhone =
            patientPhone,
        diagnosis =
            diagnosis,
        cognitiveStatus =
            cognitiveStatus,
        mobilityStatus =
            mobilityStatus,
        address =
            address,
        patientMemo =
            patientMemo,
        careStatus =
            careStatus,

        guardianId =
            guardianId,
        guardianName =
            guardianName,
        guardianPhone =
            guardianPhone,
    )
}

private fun CaregiverSurveySummaryDto
    .toDomain():
    CaregiverSurveySummary {
    return CaregiverSurveySummary(
        patientId =
            patientId,
        patientName =
            patientName,
        surveyResponseId =
            surveyResponseId,
        submittedAt =
            submittedAt,
        sections =
            sections.map {
                section ->

                CaregiverSurveySummarySection(
                    title =
                        section.title,
                    items =
                        section.items.map {
                            item ->

                            CaregiverSurveySummaryItem(
                                key =
                                    item.key,
                                label =
                                    item.label,
                                value =
                                    item.value,
                            )
                        },
                )
            },
    )
}

private fun kotlinx.serialization.json.JsonElement?
    .toDisplayText():
    String? {
    return when (this) {
        null,
        JsonNull,
        -> null

        is JsonPrimitive ->
            contentOrNull

        else ->
            toString()
    }
}