package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.CaregiverApi
import com.domandev.kscp.data.remote.dto.CareRecordBowelSleepDto
import com.domandev.kscp.data.remote.dto.CareRecordChecklistEntryDto
import com.domandev.kscp.data.remote.dto.CareRecordHandoverDto
import com.domandev.kscp.data.remote.dto.CareRecordMealDto
import com.domandev.kscp.data.remote.dto.CareRecordObservationDto
import com.domandev.kscp.data.remote.dto.CaregiverCareRecordDto
import com.domandev.kscp.data.remote.dto.DailyCareRecordUpsertRequestDto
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

data class CareRecordChecklistEntry(
    val checked: Boolean = false,
    val note: String = "",
)

data class CareRecordObservation(
    val energy: String = "보통",
    val appetite: String = "보통",
    val mood: String = "보통",
    val communication: String = "보통",
    val bodyTemperature: String = "",
)

data class CareRecordMeal(
    val intake: String = "0%",
    val water: String = "",
    val memo: String = "",
)

data class CareRecordBowelSleep(
    val bowelCount: String = "",
    val bowelType: String = "",
    val bowelIssue: Boolean = false,
    val sleepHours: String = "",
    val nightWake: String = "",
    val sleepQuality: String = "보통",
)

data class CareRecordHandover(
    val observationMemo: String = "",
    val nextCareMemo: String = "",
)

data class DailyCareRecord(
    val id: String?,
    val assignmentId: String,
    val patientId: String?,
    val caregiverId: String?,
    val careDate: String,

    val checklist:
        Map<
            String,
            CareRecordChecklistEntry
        >,

    val observation:
        CareRecordObservation,

    val meals:
        Map<
            String,
            CareRecordMeal
        >,

    val bowelSleep:
        CareRecordBowelSleep,

    val handover:
        CareRecordHandover,

    val createdAt: String?,
    val updatedAt: String?,
)

data class DailyCareRecordDraft(
    val assignmentId: String,
    val careDate: String,

    val checklist:
        Map<
            String,
            CareRecordChecklistEntry
        >,

    val observation:
        CareRecordObservation,

    val meals:
        Map<
            String,
            CareRecordMeal
        >,

    val bowelSleep:
        CareRecordBowelSleep,

    val handover:
        CareRecordHandover,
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

    suspend fun getDailyCareRecord(
        assignmentId: String,
        careDate: String,
    ): DailyCareRecord {
        return caregiverApi
            .getDailyCareRecord(
                assignmentId =
                    assignmentId,
                careDate =
                    careDate,
            )
            .toDomain()
    }

    suspend fun saveDailyCareRecord(
        draft:
            DailyCareRecordDraft,
    ): DailyCareRecord {
        val request =
            DailyCareRecordUpsertRequestDto(
                assignmentId =
                    draft.assignmentId,
                careDate =
                    draft.careDate,
                checklist =
                    draft.checklist
                        .mapValues {
                            (_, value) ->

                            CareRecordChecklistEntryDto(
                                checked =
                                    value.checked,
                                note =
                                    value.note,
                            )
                        },
                observation =
                    CareRecordObservationDto(
                        energy =
                            draft
                                .observation
                                .energy,
                        appetite =
                            draft
                                .observation
                                .appetite,
                        mood =
                            draft
                                .observation
                                .mood,
                        communication =
                            draft
                                .observation
                                .communication,
                        bodyTemperature =
                            draft
                                .observation
                                .bodyTemperature,
                    ),
                meals =
                    draft.meals
                        .mapValues {
                            (_, value) ->

                            CareRecordMealDto(
                                intake =
                                    value.intake,
                                water =
                                    value.water,
                                memo =
                                    value.memo,
                            )
                        },
                bowelSleep =
                    CareRecordBowelSleepDto(
                        bowelCount =
                            draft
                                .bowelSleep
                                .bowelCount,
                        bowelType =
                            draft
                                .bowelSleep
                                .bowelType,
                        bowelIssue =
                            draft
                                .bowelSleep
                                .bowelIssue,
                        sleepHours =
                            draft
                                .bowelSleep
                                .sleepHours,
                        nightWake =
                            draft
                                .bowelSleep
                                .nightWake,
                        sleepQuality =
                            draft
                                .bowelSleep
                                .sleepQuality,
                    ),
                handover =
                    CareRecordHandoverDto(
                        observationMemo =
                            draft
                                .handover
                                .observationMemo,
                        nextCareMemo =
                            draft
                                .handover
                                .nextCareMemo,
                    ),
            )

        return caregiverApi
            .upsertDailyCareRecord(
                request,
            )
            .toDomain()
    }
}

private fun CaregiverCareRecordDto
    .toDomain():
    DailyCareRecord {
    return DailyCareRecord(
        id = id,
        assignmentId =
            assignmentId
                .orEmpty(),
        patientId =
            patientId,
        caregiverId =
            caregiverId,
        careDate =
            careDate
                .orEmpty(),
        checklist =
            checklist.mapValues {
                (_, value) ->

                CareRecordChecklistEntry(
                    checked =
                        value.checked,
                    note =
                        value.note,
                )
            },
        observation =
            CareRecordObservation(
                energy =
                    observation.energy,
                appetite =
                    observation.appetite,
                mood =
                    observation.mood,
                communication =
                    observation
                        .communication,
                bodyTemperature =
                    observation
                        .bodyTemperature,
            ),
        meals =
            meals.mapValues {
                (_, value) ->

                CareRecordMeal(
                    intake =
                        value.intake,
                    water =
                        value.water,
                    memo =
                        value.memo,
                )
            },
        bowelSleep =
            CareRecordBowelSleep(
                bowelCount =
                    bowelSleep
                        .bowelCount,
                bowelType =
                    bowelSleep
                        .bowelType,
                bowelIssue =
                    bowelSleep
                        .bowelIssue,
                sleepHours =
                    bowelSleep
                        .sleepHours,
                nightWake =
                    bowelSleep
                        .nightWake,
                sleepQuality =
                    bowelSleep
                        .sleepQuality,
            ),
        handover =
            CareRecordHandover(
                observationMemo =
                    handover
                        .observationMemo,
                nextCareMemo =
                    handover
                        .nextCareMemo,
            ),
        createdAt =
            createdAt,
        updatedAt =
            updatedAt,
    )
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