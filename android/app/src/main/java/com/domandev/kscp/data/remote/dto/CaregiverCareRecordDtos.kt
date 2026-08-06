package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

@Serializable
data class CaregiverCareRecordDto(
    val id: String? = null,

    @SerialName("assignment_id")
    val assignmentId: String? = null,

    @SerialName("care_date")
    val careDate: String? = null,

    @SerialName("schedule_checklist")
    val scheduleChecklist:
        JsonObject? =
        null,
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