package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.CaregiverApi
import com.domandev.kscp.data.remote.dto.CaregiverAssignmentDto
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive

data class CaregiverAssignment(
    val id: String,
    val patientId: String,
    val reportRevisionId: String?,
    val guardianId: String,

    val patientName: String,
    val patientGender: String?,
    val guardianName: String?,

    val hourlyRate: String?,
    val startDate: String,
    val endDate: String,

    val status: String,
    val memo: String?,

    val requestedAt: String,
    val approvedAt: String?,
    val cancelledAt: String?,
) {
    val canAccept: Boolean
        get() =
            status == STATUS_REQUESTED

    val canReject: Boolean
        get() =
            status == STATUS_REQUESTED

    val canStart: Boolean
        get() =
            status == STATUS_ACCEPTED

    companion object {
        const val STATUS_REQUESTED =
            "REQUESTED"

        const val STATUS_ACCEPTED =
            "ACCEPTED"

        const val STATUS_ACTIVE =
            "ACTIVE"

        const val STATUS_REJECTED =
            "REJECTED"

        const val STATUS_CANCELLED =
            "CANCELLED"

        const val STATUS_COMPLETED =
            "COMPLETED"
    }
}

class CaregiverAssignmentRepository(
    private val caregiverApi:
        CaregiverApi,
) {

    suspend fun getReceivedAssignments():
        List<CaregiverAssignment> {
        return caregiverApi
            .getReceivedAssignments(
                limit = 100,
            )
            .map {
                it.toDomain()
            }
    }

    suspend fun acceptAssignment(
        assignmentId: String,
    ): CaregiverAssignment {
        return caregiverApi
            .acceptAssignment(
                assignmentId,
            )
            .toDomain()
    }

    suspend fun rejectAssignment(
        assignmentId: String,
    ): CaregiverAssignment {
        return caregiverApi
            .rejectAssignment(
                assignmentId,
            )
            .toDomain()
    }

    suspend fun startAssignment(
        assignmentId: String,
    ): CaregiverAssignment {
        return caregiverApi
            .startAssignment(
                assignmentId,
            )
            .toDomain()
    }
}

private fun CaregiverAssignmentDto.toDomain():
    CaregiverAssignment {
    return CaregiverAssignment(
        id = id,
        patientId = patientId,
        reportRevisionId =
            reportRevisionId,
        guardianId = guardianId,
        patientName =
            patientName
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "이름 미등록 환자",
        patientGender =
            patientGender,
        guardianName =
            guardianName
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },
        hourlyRate =
            hourlyRate.toPlainText(),
        startDate = startDate,
        endDate = endDate,
        status = status,
        memo =
            memo
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },
        requestedAt = requestedAt,
        approvedAt = approvedAt,
        cancelledAt = cancelledAt,
    )
}

private fun JsonElement?.toPlainText():
    String? {
    if (
        this == null ||
        this is JsonNull
    ) {
        return null
    }

    return (this as? JsonPrimitive)
        ?.content
        ?.trim()
        ?.takeIf {
            it.isNotBlank()
        }
}