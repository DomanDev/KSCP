package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.GuardianApi
import com.domandev.kscp.data.remote.dto.CaregiverProfileDto
import com.domandev.kscp.data.remote.dto.GuardianCaregiverReviewListDto
import com.domandev.kscp.data.remote.dto.CaregiverAssignmentDto
import com.domandev.kscp.data.remote.dto.GuardianCaregiverAssignmentCreateDto
import com.domandev.kscp.data.remote.dto.GuardianCaregiverAssignmentCompleteDto
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

data class GuardianAvailableCaregiver(
    val id: String,
    val name: String,
    val gender: String?,
    val birthDate: String?,
    val experienceYears: Int,
    val introduction: String,
    val services: List<String>,
    val serviceRegions: List<String>,
    val languages: List<String>,
    val certifications: List<String>,
    val preferredWorkTypes:
        List<String>,
    val availability:
        Map<String, List<Int>>,
    val baseHourlyRate: String,
    val rating: String?,
    val reviewCount: Int,
    val status: String,
)

data class GuardianCaregiverReview(
    val id: String,
    val rating: Int,
    val comment: String?,
    val createdAt: String,
)

data class GuardianCaregiverRatingCount(
    val rating: Int,
    val count: Int,
)

data class GuardianCaregiverReviews(
    val averageRating: String?,
    val reviewCount: Int,
    val ratingCounts:
        List<GuardianCaregiverRatingCount>,
    val reviews:
        List<GuardianCaregiverReview>,
)

data class GuardianCaregiverAssignmentInput(
    val patientId: String,
    val reportRevisionId: String,
    val caregiverId: String,
    val hourlyRate: Double,
    val startDate: String,
    val endDate: String,

    val workDays:
        List<String>,

    val dailyStartTime:
        String?,

    val dailyEndTime:
        String?,

    val memo: String?,
)

data class GuardianCaregiverAssignmentResult(
    val id: String,
    val patientId: String,
    val caregiverId: String,
    val status: String,
)

data class GuardianCaregiverAssignment(
    val id: String,

    val patientId: String,

    val caregiverId: String,

    val patientName: String,

    val caregiverName: String,

    val hourlyRate: String?,

    val startDate: String,

    val endDate: String,

    val workDays:
        List<String> =
        emptyList(),

    val dailyStartTime:
        String? = null,

    val dailyEndTime:
        String? = null,

    val dailyWorkMinutes:
        Int = 0,

    val status: String,

    val memo: String?,

    val requestedAt: String,

    val caregiverCompletionRequestedAt:
        String?,

    val completedAt:
        String?,
) {
    val canCancelOnGuardianUi:
        Boolean
        get() =
            status == "REQUESTED" ||
                status == "ACCEPTED"

    val canCompleteOnGuardianUi:
        Boolean
        get() =
            status ==
                "ACTIVE" &&
                caregiverCompletionRequestedAt !=
                null

    val displayStatus:
        String
        get() =
            if (
                status == "ACTIVE" &&
                caregiverCompletionRequestedAt !=
                null
            ) {
                "완료 확인 대기"
            } else {
                when (
                    status
                ) {
                    "REQUESTED" ->
                        "요청"

                    "ACCEPTED" ->
                        "수락"

                    "REJECTED" ->
                        "거절"

                    "ACTIVE" ->
                        "진행"

                    "CANCELLED" ->
                        "취소"

                    "COMPLETED" ->
                        "완료"

                    else ->
                        status
                }
            }
}

class GuardianCaregiverRepository(
    private val guardianApi:
        GuardianApi,
) {

    suspend fun getAvailableCaregivers():
        List<GuardianAvailableCaregiver> {
        return guardianApi
            .getAvailableCaregivers(
                limit = 100,
            )
            .map {
                it.toGuardianDomain()
            }
    }

    suspend fun getCaregiver(
        caregiverId: String,
    ): GuardianAvailableCaregiver {
        return guardianApi
            .getAvailableCaregiver(
                caregiverId =
                    caregiverId,
            )
            .toGuardianDomain()
    }

    suspend fun getCaregiverReviews(
        caregiverId: String,
    ): GuardianCaregiverReviews {
        return guardianApi
            .getAvailableCaregiverReviews(
                caregiverId =
                    caregiverId,
                limit = 50,
            )
            .toGuardianDomain()
    }

    suspend fun createAssignment(
        input:
            GuardianCaregiverAssignmentInput,
    ): GuardianCaregiverAssignmentResult {

        return guardianApi
            .createCaregiverAssignment(
                request =
                    GuardianCaregiverAssignmentCreateDto(
                        patientId =
                            input.patientId,

                        reportRevisionId =
                            input.reportRevisionId,

                        caregiverId =
                            input.caregiverId,

                        hourlyRate =
                            input.hourlyRate,

                        startDate =
                            input.startDate,

                        endDate =
                            input.endDate,

                        workDays =
                            input.workDays,

                        dailyStartTime =
                            input.dailyStartTime,

                        dailyEndTime =
                            input.dailyEndTime,

                        /*
                        * 0으로 보내면 시작/종료 시간이 있을 경우
                        * 백엔드 validator가 자동 계산한다.
                        */
                        dailyWorkMinutes =
                            0,

                        memo =
                            input.memo
                                ?.trim()
                                ?.takeIf {
                                    it.isNotBlank()
                                },
                    ),
            )
            .toGuardianAssignmentResult()
    }

    suspend fun getMyAssignments():
        List<GuardianCaregiverAssignment> {

        return guardianApi
            .getMyCaregiverAssignments(
                limit = 100,
            )
            .map {
                it.toGuardianAssignment()
            }
    }

    suspend fun cancelAssignment(
        assignmentId: String,
    ): GuardianCaregiverAssignment {

        return guardianApi
            .cancelCaregiverAssignment(
                assignmentId =
                    assignmentId,
            )
            .toGuardianAssignment()
    }

    suspend fun completeAssignment(
        assignmentId:
            String,

        rating:
            Int,

        comment:
            String?,
    ): GuardianCaregiverAssignment {

        return guardianApi
            .completeCaregiverAssignment(
                assignmentId =
                    assignmentId,

                request =
                    GuardianCaregiverAssignmentCompleteDto(
                        rating =
                            rating,

                        comment =
                            comment
                                ?.trim()
                                ?.takeIf {
                                    it.isNotBlank()
                                },
                    ),
            )
            .toGuardianAssignment()
    }
}

private fun CaregiverProfileDto
    .toGuardianDomain():
    GuardianAvailableCaregiver {

    return GuardianAvailableCaregiver(
        id = id,

        name =
            name.trim()
                .ifBlank {
                    "이름 미등록"
                },

        gender =
            gender
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },

        birthDate =
            birthDate,

        experienceYears =
            experienceYears ?: 0,

        introduction =
            introduction
                ?.trim()
                .orEmpty(),

        services =
            services.toStringList(),

        serviceRegions =
            serviceRegions
                .toStringList(),

        languages =
            languages.toStringList(),

        certifications =
            certifications
                .toStringList(),

        preferredWorkTypes =
            preferredWorkTypes
                .toStringList(),

        availability =
            availability
                .toAvailabilityMap(),

        baseHourlyRate =
            baseHourlyRate
                .toPlainText()
                ?: "0",

        rating =
            rating.toPlainText(),

        reviewCount =
            reviewCount,

        status =
            status,
    )
}

private fun GuardianCaregiverReviewListDto
    .toGuardianDomain():
    GuardianCaregiverReviews {

    return GuardianCaregiverReviews(
        averageRating =
            averageRating
                .toPlainText(),

        reviewCount =
            reviewCount,

        ratingCounts =
            ratingCounts
                .sortedByDescending {
                    it.rating
                }
                .map {
                    GuardianCaregiverRatingCount(
                        rating =
                            it.rating,
                        count =
                            it.count,
                    )
                },

        reviews =
            reviews.map {
                GuardianCaregiverReview(
                    id =
                        it.id,

                    rating =
                        it.rating,

                    comment =
                        it.comment
                            ?.trim()
                            ?.takeIf {
                                comment ->
                                comment.isNotBlank()
                            },

                    createdAt =
                        it.createdAt,
                )
            },
    )
}

private fun List<JsonElement>
    .toStringList():
    List<String> {

    return mapNotNull {
        element ->

        when (
            element
        ) {
            is JsonPrimitive ->
                element.content
                    .trim()
                    .takeIf {
                        it.isNotBlank()
                    }

            else ->
                null
        }
    }
}

private fun JsonObject
    .toAvailabilityMap():
    Map<String, List<Int>> {

    return entries
        .mapNotNull {
            (
                day,
                value,
            ) ->

            val array =
                value as? JsonArray
                    ?: return@mapNotNull null

            val hours =
                array
                    .mapNotNull {
                        element ->

                        (
                            element
                                as? JsonPrimitive
                        )
                            ?.content
                            ?.toIntOrNull()
                    }
                    .filter {
                        it in 0..23
                    }
                    .distinct()
                    .sorted()

            if (
                hours.isEmpty()
            ) {
                null
            } else {
                day to hours
            }
        }
        .toMap()
}

private fun JsonElement?.toPlainText():
    String? {

    if (
        this == null ||
        this is JsonNull
    ) {
        return null
    }

    return (
        this as? JsonPrimitive
    )
        ?.content
        ?.trim()
        ?.takeIf {
            it.isNotBlank()
        }
}

private fun CaregiverAssignmentDto
    .toGuardianAssignmentResult():
    GuardianCaregiverAssignmentResult {

    return GuardianCaregiverAssignmentResult(
        id =
            id,

        patientId =
            patientId,

        caregiverId =
            caregiverId,

        status =
            status,
    )
}

private fun CaregiverAssignmentDto
    .toGuardianAssignment():
    GuardianCaregiverAssignment {

    return GuardianCaregiverAssignment(
        id =
            id,

        patientId =
            patientId,

        caregiverId =
            caregiverId,

        patientName =
            patientName
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "이름 미등록 환자",

        caregiverName =
            caregiverName
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
                ?: "이름 미등록 간병인",

        hourlyRate =
            hourlyRate
                .toPlainText(),

        startDate =
            startDate,

        endDate =
            endDate,

        workDays =
            workDays,

        dailyStartTime =
            dailyStartTime,

        dailyEndTime =
            dailyEndTime,

        dailyWorkMinutes =
            dailyWorkMinutes,

        status =
            status,

        memo =
            memo
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },

        requestedAt =
            requestedAt,

        caregiverCompletionRequestedAt =
            caregiverCompletionRequestedAt,

        completedAt =
            completedAt,
    )
}