package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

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

@Serializable
data class GuardianCompletedCareReviewDto(
    val rating:
        Int,

    val comment:
        String? = null,

    @SerialName("created_at")
    val createdAt:
        String,
)

@Serializable
data class GuardianCompletedCareRecordDto(
    val id:
        String,

    @SerialName("assignment_id")
    val assignmentId:
        String,

    @SerialName("patient_id")
    val patientId:
        String,

    @SerialName("caregiver_id")
    val caregiverId:
        String,

    @SerialName("care_date")
    val careDate:
        String,

    @SerialName("work_minutes")
    val workMinutes:
        Int = 0,

    @SerialName("night_minutes")
    val nightMinutes:
        Int = 0,

    @SerialName("holiday_minutes")
    val holidayMinutes:
        Int = 0,

    val checklist:
        JsonObject =
        JsonObject(
            emptyMap(),
        ),

    @SerialName("schedule_checklist")
    val scheduleChecklist:
        JsonObject =
        JsonObject(
            emptyMap(),
        ),

    val observation:
        JsonObject =
        JsonObject(
            emptyMap(),
        ),

    val meals:
        JsonObject =
        JsonObject(
            emptyMap(),
        ),

    @SerialName("bowel_sleep")
    val bowelSleep:
        JsonObject =
        JsonObject(
            emptyMap(),
        ),

    val handover:
        JsonObject =
        JsonObject(
            emptyMap(),
        ),

    @SerialName("risk_level")
    val riskLevel:
        String = "NORMAL",

    @SerialName("risk_category")
    val riskCategory:
        String? = null,

    @SerialName("created_at")
    val createdAt:
        String,

    @SerialName("updated_at")
    val updatedAt:
        String,
)

@Serializable
data class GuardianCompletedCareHistoryDto(
    @SerialName("assignment_id")
    val assignmentId:
        String,

    @SerialName("patient_id")
    val patientId:
        String,

    @SerialName("caregiver_id")
    val caregiverId:
        String,

    @SerialName("patient_name")
    val patientName:
        String,

    @SerialName("caregiver_name")
    val caregiverName:
        String,

    @SerialName("start_date")
    val startDate:
        String,

    @SerialName("end_date")
    val endDate:
        String,

    @SerialName("hourly_rate")
    val hourlyRate:
        JsonElement? = null,

    @SerialName("assignment_memo")
    val assignmentMemo:
        String? = null,

    @SerialName("completed_at")
    val completedAt:
        String? = null,

    val review:
        GuardianCompletedCareReviewDto? =
        null,

    @SerialName("care_records")
    val careRecords:
        List<GuardianCompletedCareRecordDto> =
        emptyList(),
)