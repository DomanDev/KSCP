package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

@Serializable
data class CaregiverCareRecordDto(
    val id: String? = null,

    @SerialName("assignment_id")
    val assignmentId: String? = null,

    @SerialName("patient_id")
    val patientId: String? = null,

    @SerialName("caregiver_id")
    val caregiverId: String? = null,

    @SerialName("care_date")
    val careDate: String? = null,

    val checklist:
        Map<
            String,
            CareRecordChecklistEntryDto
        > =
        emptyMap(),

    val observation:
        CareRecordObservationDto =
        CareRecordObservationDto(),

    val meals:
        Map<
            String,
            CareRecordMealDto
        > =
        emptyMap(),

    @SerialName("bowel_sleep")
    val bowelSleep:
        CareRecordBowelSleepDto =
        CareRecordBowelSleepDto(),

    val handover:
        CareRecordHandoverDto =
        CareRecordHandoverDto(),

    @SerialName("schedule_checklist")
    val scheduleChecklist:
        JsonObject? =
        null,

    @SerialName("created_at")
    val createdAt: String? = null,

    @SerialName("updated_at")
    val updatedAt: String? = null,
)

@Serializable
data class CareRecordChecklistEntryDto(
    val checked: Boolean = false,
    val note: String = "",
)

@Serializable
data class CareRecordObservationDto(
    val energy: String = "보통",
    val appetite: String = "보통",
    val mood: String = "보통",
    val communication: String = "보통",
    val bodyTemperature: String = "",
)

@Serializable
data class CareRecordMealDto(
    val intake: String = "0%",
    val water: String = "",
    val memo: String = "",
)

@Serializable
data class CareRecordBowelSleepDto(
    val bowelCount: String = "",
    val bowelType: String = "",
    val bowelIssue: Boolean = false,
    val sleepHours: String = "",
    val nightWake: String = "",
    val sleepQuality: String = "보통",
)

@Serializable
data class CareRecordHandoverDto(
    val observationMemo: String = "",
    val nextCareMemo: String = "",
)

@Serializable
data class ScheduleChecklistUpsertRequestDto(
    @SerialName("assignment_id")
    val assignmentId: String,

    @SerialName("care_date")
    val careDate: String,

    @SerialName("report_revision_id")
    val reportRevisionId: String,

    @SerialName("item_ids")
    val itemIds: List<String>,

    @SerialName("checked_item_ids")
    val checkedItemIds:
        List<String>,
)

@Serializable
data class DailyCareRecordUpsertRequestDto(
    @SerialName("assignment_id")
    val assignmentId: String,

    @SerialName("care_date")
    val careDate: String,

    val checklist:
        Map<
            String,
            CareRecordChecklistEntryDto
        >,

    val observation:
        CareRecordObservationDto,

    val meals:
        Map<
            String,
            CareRecordMealDto
        >,

    @SerialName("bowel_sleep")
    val bowelSleep:
        CareRecordBowelSleepDto,

    val handover:
        CareRecordHandoverDto,
)