package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.CaregiverApi
import com.domandev.kscp.data.remote.dto.ScheduleChecklistUpsertRequestDto
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

data class StoredScheduleChecklist(
    val reportRevisionId:
        String? =
        null,
    val itemIds:
        List<String> =
        emptyList(),
    val checkedItemIds:
        List<String> =
        emptyList(),
)

class CaregiverCareRecordRepository(
    private val caregiverApi:
        CaregiverApi,
) {

    suspend fun getDailyScheduleChecklist(
        assignmentId: String,
        careDate: String,
    ): StoredScheduleChecklist {
        return caregiverApi
            .getDailyCareRecord(
                assignmentId =
                    assignmentId,
                careDate =
                    careDate,
            )
            .scheduleChecklist
            .toStoredChecklist()
    }

    suspend fun saveDailyScheduleChecklist(
        assignmentId: String,
        careDate: String,
        reportRevisionId: String,
        itemIds: List<String>,
        checkedItemIds:
            List<String>,
    ): StoredScheduleChecklist {
        val response =
            caregiverApi
                .upsertDailyScheduleChecklist(
                    ScheduleChecklistUpsertRequestDto(
                        assignmentId =
                            assignmentId,
                        careDate =
                            careDate,
                        reportRevisionId =
                            reportRevisionId,
                        itemIds =
                            itemIds.distinct(),
                        checkedItemIds =
                            checkedItemIds
                                .distinct(),
                    ),
                )

        return response
            .scheduleChecklist
            .toStoredChecklist()
    }
}

private fun JsonObject?
    .toStoredChecklist():
    StoredScheduleChecklist {
    return StoredScheduleChecklist(
        reportRevisionId =
            (
                this
                    ?.get(
                        "report_revision_id",
                    ) as?
                    JsonPrimitive
                )
                ?.contentOrNull
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                },
        itemIds =
            getUniqueStrings(
                key = "item_ids",
            ),
        checkedItemIds =
            getUniqueStrings(
                key =
                    "checked_item_ids",
            ),
    )
}

private fun JsonObject?
    .getUniqueStrings(
        key: String,
    ): List<String> {
    val values =
        this?.get(key) as?
            JsonArray
            ?: return emptyList()

    return values
        .mapNotNull {
            element ->

            (
                element as?
                    JsonPrimitive
                )
                ?.contentOrNull
                ?.trim()
                ?.takeIf {
                    it.isNotBlank()
                }
        }
        .distinct()
}