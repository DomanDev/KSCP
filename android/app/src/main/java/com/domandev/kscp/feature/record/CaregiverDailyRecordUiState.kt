package com.domandev.kscp.feature.record

import com.domandev.kscp.data.repository.CareRecordBowelSleep
import com.domandev.kscp.data.repository.CareRecordChecklistEntry
import com.domandev.kscp.data.repository.CareRecordHandover
import com.domandev.kscp.data.repository.CareRecordMeal
import com.domandev.kscp.data.repository.CareRecordObservation
import com.domandev.kscp.data.repository.CaregiverAssignment
import java.time.LocalDate

enum class CareRecordSection(
    val label: String,
) {
    CHECKLIST("돌봄 체크리스트"),
    OBSERVATION("전반적 관찰"),
    MEALS("식사·영양"),
    BOWEL_SLEEP("배변·수면"),
    HANDOVER("인수인계"),
}

enum class ObservationField {
    ENERGY,
    APPETITE,
    MOOD,
    COMMUNICATION,
    BODY_TEMPERATURE,
}

enum class MealField {
    INTAKE,
    WATER,
    MEMO,
}

enum class BowelSleepField {
    BOWEL_COUNT,
    BOWEL_TYPE,
    SLEEP_HOURS,
    NIGHT_WAKE,
    SLEEP_QUALITY,
}

enum class HandoverField {
    OBSERVATION_MEMO,
    NEXT_CARE_MEMO,
}

data class CareRecordCategoryDefinition(
    val id: String,
    val title: String,
    val description: String,
)

val careRecordCategories =
    listOf(
        CareRecordCategoryDefinition(
            id = "physical-care",
            title = "신체 돌봄",
            description =
                "세면·목욕·구강위생·착탈의·배변 보조·체위 변경",
        ),
        CareRecordCategoryDefinition(
            id = "mobility-support",
            title = "이동 지원",
            description =
                "보행 보조·휠체어 이동·외출 동행·낙상 예방",
        ),
        CareRecordCategoryDefinition(
            id = "meal-nutrition",
            title = "식사·영양",
            description =
                "식사 준비·식사 보조·수분 섭취·식사량 확인",
        ),
        CareRecordCategoryDefinition(
            id = "daily-living",
            title = "생활 가사",
            description =
                "청소·세탁·장보기·병원 동행",
        ),
        CareRecordCategoryDefinition(
            id = "exercise-assist",
            title = "운동 보조",
            description =
                "스트레칭·관절 운동·산책·호흡 운동",
        ),
        CareRecordCategoryDefinition(
            id = "emotional-care",
            title = "정서 돌봄",
            description =
                "말벗·취미 활동·사회 활동 지원",
        ),
        CareRecordCategoryDefinition(
            id = "cognitive-activity",
            title = "인지 활동",
            description =
                "퍼즐·독서·회상 대화·달력 확인",
        ),
        CareRecordCategoryDefinition(
            id = "safety-management",
            title = "안전 관리",
            description =
                "안전 점검·환기·온습도·비상 연락 체계",
        ),
        CareRecordCategoryDefinition(
            id = "medication-reminder",
            title = "복약 알림",
            description =
                "복약 시간 알림·약 챙기기·복약 여부 확인",
        ),
        CareRecordCategoryDefinition(
            id = "sleep-care",
            title = "수면 돌봄",
            description =
                "취침 준비·야간 관찰·수면 환경 조성",
        ),
    )

val careRecordMealNames =
    listOf(
        "아침 식사",
        "점심 식사",
        "저녁 식사",
    )

val careRecordQualityOptions =
    listOf(
        "좋음",
        "보통",
        "나쁨",
    )

val careRecordIntakeOptions =
    listOf(
        "0%",
        "25%",
        "50%",
        "75%",
        "100%",
    )

data class CaregiverDailyRecordForm(
    val checklist:
        Map<
            String,
            CareRecordChecklistEntry
        > =
        createEmptyCareRecordChecklist(),

    val observation:
        CareRecordObservation =
        CareRecordObservation(),

    val meals:
        Map<
            String,
            CareRecordMeal
        > =
        createEmptyCareRecordMeals(),

    val bowelSleep:
        CareRecordBowelSleep =
        CareRecordBowelSleep(),

    val handover:
        CareRecordHandover =
        CareRecordHandover(),
)

data class CaregiverDailyRecordUiState(
    val assignments:
        List<CaregiverAssignment> =
        emptyList(),

    val selectedAssignmentId:
        String? =
        null,

    val careDate:
        LocalDate? =
        null,

    val form:
        CaregiverDailyRecordForm =
        CaregiverDailyRecordForm(),

    val savedForm:
        CaregiverDailyRecordForm =
        CaregiverDailyRecordForm(),

    val loadedRecordId:
        String? =
        null,

    val isLoadingAssignments:
        Boolean =
        false,

    val isLoadingRecord:
        Boolean =
        false,

    val isSaving:
        Boolean =
        false,

    val isRecordReady:
        Boolean =
        false,

    val errorMessage:
        String? =
        null,

    val noticeMessage:
        String? =
        null,

    val successMessage:
        String? =
        null,
) {
    val selectedAssignment:
        CaregiverAssignment?
        get() =
            assignments.firstOrNull {
                it.id ==
                    selectedAssignmentId
            }

    val isCompletionLocked:
        Boolean
        get() =
            selectedAssignment
                ?.isCompletionRequested ==
                true

    val canEditSelectedRecord:
        Boolean
        get() =
            selectedAssignment
                ?.canEditCareRecords ==
                true

    val hasUnsavedChanges:
        Boolean
        get() =
            form != savedForm

    val canSave:
        Boolean
        get() =
            canEditSelectedRecord &&
                careDate != null &&
                isRecordReady &&
                !isLoadingAssignments &&
                !isLoadingRecord &&
                !isSaving
}

fun createEmptyDailyRecordForm():
    CaregiverDailyRecordForm {
    return CaregiverDailyRecordForm(
        checklist =
            createEmptyCareRecordChecklist(),
        observation =
            CareRecordObservation(),
        meals =
            createEmptyCareRecordMeals(),
        bowelSleep =
            CareRecordBowelSleep(),
        handover =
            CareRecordHandover(),
    )
}

private fun createEmptyCareRecordChecklist():
    Map<
        String,
        CareRecordChecklistEntry
    > {
    return careRecordCategories
        .associate {
            it.id to
                CareRecordChecklistEntry()
        }
}

private fun createEmptyCareRecordMeals():
    Map<
        String,
        CareRecordMeal
    > {
    return careRecordMealNames
        .associateWith {
            CareRecordMeal()
        }
}