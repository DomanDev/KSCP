package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement

@Serializable
data class GuardianCaregiverReviewDto(
    val id: String,

    val rating: Int,

    val comment: String? = null,

    @SerialName("created_at")
    val createdAt: String,
)

@Serializable
data class GuardianCaregiverRatingCountDto(
    val rating: Int,

    val count: Int,
)

@Serializable
data class GuardianCaregiverReviewListDto(
    @SerialName("average_rating")
    val averageRating:
        JsonElement? = null,

    @SerialName("review_count")
    val reviewCount: Int = 0,

    @SerialName("rating_counts")
    val ratingCounts:
        List<GuardianCaregiverRatingCountDto> =
        emptyList(),

    val reviews:
        List<GuardianCaregiverReviewDto> =
        emptyList(),
)

@Serializable
data class GuardianCaregiverAssignmentCreateDto(
    @SerialName("patient_id")
    val patientId: String,

    @SerialName("report_revision_id")
    val reportRevisionId: String,

    @SerialName("caregiver_id")
    val caregiverId: String,

    @SerialName("hourly_rate")
    val hourlyRate: Double,

    @SerialName("start_date")
    val startDate: String,

    @SerialName("end_date")
    val endDate: String,

    @SerialName("work_days")
    val workDays:
        List<String> =
        emptyList(),

    @SerialName("daily_start_time")
    val dailyStartTime:
        String? = null,

    @SerialName("daily_end_time")
    val dailyEndTime:
        String? = null,

    @SerialName("daily_work_minutes")
    val dailyWorkMinutes:
        Int = 0,

    val memo: String? = null,
)

@Serializable
data class GuardianCaregiverAssignmentCompleteDto(
    val rating:
        Int,

    val comment:
        String? = null,
)