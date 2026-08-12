package com.domandev.kscp.feature.record

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CareRecordBowelSleep
import com.domandev.kscp.data.repository.CareRecordChecklistEntry
import com.domandev.kscp.data.repository.CareRecordHandover
import com.domandev.kscp.data.repository.CareRecordMeal
import com.domandev.kscp.data.repository.CareRecordObservation
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.DailyCareRecord
import com.domandev.kscp.data.repository.DailyCareRecordDraft
import java.io.IOException
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverDailyRecordViewModel(
    private val assignmentRepository:
        CaregiverAssignmentRepository,
    private val careRecordRepository:
        CaregiverCareRecordRepository,
    private val todayProvider:
        () -> LocalDate = {
            LocalDate.now(
                ZoneId.of(
                    "Asia/Seoul",
                ),
            )
        },
) : ViewModel() {

    private var recordLoadJob:
        Job? =
        null

    private val _uiState =
        MutableStateFlow(
            CaregiverDailyRecordUiState(),
        )

    val uiState:
        StateFlow<
            CaregiverDailyRecordUiState
        > =
        _uiState.asStateFlow()

    init {
        loadAssignments()
    }

    fun loadAssignments() {
        if (
            _uiState.value
                .isLoadingAssignments
        ) {
            return
        }

        recordLoadJob
            ?.cancel()

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoadingAssignments =
                        true,
                    errorMessage =
                        null,
                    noticeMessage =
                        null,
                    successMessage =
                        null,
                )
            }

            try {
                val assignments =
                    assignmentRepository
                        .getReceivedAssignments()
                        .filter {
                            it.status ==
                                CaregiverAssignment
                                    .STATUS_ACTIVE
                        }
                        .sortedBy {
                            it.patientName
                        }

                val currentId =
                    _uiState.value
                        .selectedAssignmentId

                val selectedAssignment =
                    assignments
                        .firstOrNull {
                            it.id ==
                                currentId
                        }
                        ?: assignments
                            .firstOrNull()

                val selectedDate =
                    selectedAssignment
                        ?.resolveCareDate(
                            preferredDate =
                                _uiState.value
                                    .careDate
                                    ?: todayProvider(),
                            today =
                                todayProvider(),
                        )

                _uiState.update {
                    it.copy(
                        assignments =
                            assignments,
                        selectedAssignmentId =
                            selectedAssignment
                                ?.id,
                        careDate =
                            selectedDate,
                        form =
                            createEmptyDailyRecordForm(),
                        savedForm =
                            createEmptyDailyRecordForm(),
                        loadedRecordId =
                            null,
                        isLoadingAssignments =
                            false,
                        isRecordReady =
                            false,
                        noticeMessage =
                            when {
                                assignments
                                    .isEmpty() ->
                                    "현재 돌봄 기록을 작성할 수 있는 진행 중 배정이 없습니다."

                                selectedDate ==
                                    null ->
                                    "선택한 배정에는 기록할 수 있는 날짜가 없습니다."

                                else -> null
                            },
                    )
                }

                loadSelectedRecord()
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        assignments =
                            emptyList(),
                        selectedAssignmentId =
                            null,
                        careDate =
                            null,
                        isLoadingAssignments =
                            false,
                        isRecordReady =
                            false,
                        errorMessage =
                            exception
                                .toLoadMessage(),
                    )
                }
            }
        }
    }

    fun selectAssignment(
        assignmentId: String,
    ) {
        val assignment =
            _uiState.value
                .assignments
                .firstOrNull {
                    it.id ==
                        assignmentId
                }
                ?: return

        val nextDate =
            assignment.resolveCareDate(
                preferredDate =
                    _uiState.value
                        .careDate
                        ?: todayProvider(),
                today =
                    todayProvider(),
            )

        _uiState.update {
            it.copy(
                selectedAssignmentId =
                    assignmentId,
                careDate =
                    nextDate,
                form =
                    createEmptyDailyRecordForm(),
                savedForm =
                    createEmptyDailyRecordForm(),
                loadedRecordId =
                    null,
                isRecordReady =
                    false,
                errorMessage =
                    null,
                successMessage =
                    null,
                noticeMessage =
                    if (nextDate == null) {
                        "선택한 배정에는 기록할 수 있는 날짜가 없습니다."
                    } else {
                        null
                    },
            )
        }

        loadSelectedRecord()
    }

    fun selectCareDate(
        date: LocalDate,
    ) {
        val assignment =
            _uiState.value
                .selectedAssignment
                ?: return

        val resolvedDate =
            assignment.resolveCareDate(
                preferredDate =
                    date,
                today =
                    todayProvider(),
            )

        if (resolvedDate != date) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        "배정 시작일부터 오늘 사이의 날짜만 선택할 수 있습니다.",
                    successMessage =
                        null,
                )
            }
            return
        }

        _uiState.update {
            it.copy(
                careDate =
                    date,
                form =
                    createEmptyDailyRecordForm(),
                savedForm =
                    createEmptyDailyRecordForm(),
                loadedRecordId =
                    null,
                isRecordReady =
                    false,
                errorMessage =
                    null,
                successMessage =
                    null,
                noticeMessage =
                    null,
            )
        }

        loadSelectedRecord()
    }

    fun toggleChecklistCategory(
        categoryId: String,
    ) {
        updateForm {
            current ->

            val entry =
                current.checklist[
                    categoryId
                ] ?: return@updateForm current

            current.copy(
                checklist =
                    current.checklist +
                        (
                            categoryId to
                                entry.copy(
                                    checked =
                                        !entry.checked,
                                )
                            ),
            )
        }
    }

    fun updateChecklistNote(
        categoryId: String,
        note: String,
    ) {
        updateForm {
            current ->

            val entry =
                current.checklist[
                    categoryId
                ]
                    ?: CareRecordChecklistEntry()

            current.copy(
                checklist =
                    current.checklist +
                        (
                            categoryId to
                                entry.copy(
                                    note =
                                        note,
                                )
                            ),
            )
        }
    }

    fun updateObservation(
        field: ObservationField,
        value: String,
    ) {
        updateForm {
            current ->

            val observation =
                current.observation

            current.copy(
                observation =
                    when (field) {
                        ObservationField
                            .ENERGY ->
                            observation.copy(
                                energy = value,
                            )

                        ObservationField
                            .APPETITE ->
                            observation.copy(
                                appetite = value,
                            )

                        ObservationField
                            .MOOD ->
                            observation.copy(
                                mood = value,
                            )

                        ObservationField
                            .COMMUNICATION ->
                            observation.copy(
                                communication =
                                    value,
                            )

                        ObservationField
                            .BODY_TEMPERATURE ->
                            observation.copy(
                                bodyTemperature =
                                    value,
                            )
                    },
            )
        }
    }

    fun updateMeal(
        mealName: String,
        field: MealField,
        value: String,
    ) {
        updateForm {
            current ->

            val meal =
                current.meals[
                    mealName
                ] ?: CareRecordMeal()

            val updatedMeal =
                when (field) {
                    MealField.INTAKE ->
                        meal.copy(
                            intake = value,
                        )

                    MealField.WATER ->
                        meal.copy(
                            water = value,
                        )

                    MealField.MEMO ->
                        meal.copy(
                            memo = value,
                        )
                }

            current.copy(
                meals =
                    current.meals +
                        (
                            mealName to
                                updatedMeal
                            ),
            )
        }
    }

    fun updateBowelSleep(
        field: BowelSleepField,
        value: String,
    ) {
        updateForm {
            current ->

            val bowelSleep =
                current.bowelSleep

            current.copy(
                bowelSleep =
                    when (field) {
                        BowelSleepField
                            .BOWEL_COUNT ->
                            bowelSleep.copy(
                                bowelCount =
                                    value,
                            )

                        BowelSleepField
                            .BOWEL_TYPE ->
                            bowelSleep.copy(
                                bowelType =
                                    value,
                            )

                        BowelSleepField
                            .SLEEP_HOURS ->
                            bowelSleep.copy(
                                sleepHours =
                                    value,
                            )

                        BowelSleepField
                            .NIGHT_WAKE ->
                            bowelSleep.copy(
                                nightWake =
                                    value,
                            )

                        BowelSleepField
                            .SLEEP_QUALITY ->
                            bowelSleep.copy(
                                sleepQuality =
                                    value,
                            )
                    },
            )
        }
    }

    fun updateBowelIssue(
        value: Boolean,
    ) {
        updateForm {
            current ->

            current.copy(
                bowelSleep =
                    current
                        .bowelSleep
                        .copy(
                            bowelIssue =
                                value,
                        ),
            )
        }
    }

    fun updateHandover(
        field: HandoverField,
        value: String,
    ) {
        updateForm {
            current ->

            val handover =
                current.handover

            current.copy(
                handover =
                    when (field) {
                        HandoverField
                            .OBSERVATION_MEMO ->
                            handover.copy(
                                observationMemo =
                                    value,
                            )

                        HandoverField
                            .NEXT_CARE_MEMO ->
                            handover.copy(
                                nextCareMemo =
                                    value,
                            )
                    },
            )
        }
    }

    fun saveRecord() {
        val state =
            _uiState.value

        val assignment =
            state.selectedAssignment

        val careDate =
            state.careDate

        if (
            assignment == null ||
            careDate == null ||
            !state.isRecordReady
        ) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        "환자와 유효한 돌봄 날짜를 선택한 뒤 다시 저장해 주세요.",
                    successMessage =
                        null,
                )
            }
            return
        }

        if (
            !assignment.canEditCareRecords
        ) {
            _uiState.update {
                it.copy(
                    errorMessage =
                        if (
                            assignment
                                .isCompletionRequested
                        ) {
                            "돌봄 완료 요청이 접수되어 더 이상 돌봄 기록을 작성하거나 수정할 수 없습니다."
                        } else {
                            "돌봄 진행 중인 배정에서만 기록을 작성하거나 수정할 수 있습니다."
                        },

                    successMessage =
                        null,
                )
            }

            return
        }

        if (state.isSaving) {
            return
        }

        val wasExisting =
            state.loadedRecordId !=
                null

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSaving =
                        true,
                    errorMessage =
                        null,
                    successMessage =
                        null,
                    noticeMessage =
                        null,
                )
            }

            try {
                val savedRecord =
                    careRecordRepository
                        .saveDailyCareRecord(
                            DailyCareRecordDraft(
                                assignmentId =
                                    assignment.id,
                                careDate =
                                    careDate
                                        .toString(),
                                checklist =
                                    state
                                        .form
                                        .checklist,
                                observation =
                                    state
                                        .form
                                        .observation,
                                meals =
                                    state
                                        .form
                                        .meals,
                                bowelSleep =
                                    state
                                        .form
                                        .bowelSleep,
                                handover =
                                    state
                                        .form
                                        .handover,
                            ),
                        )

                val savedForm =
                    savedRecord
                        .toForm()

                _uiState.update {
                    it.copy(
                        form =
                            savedForm,
                        savedForm =
                            savedForm,
                        loadedRecordId =
                            savedRecord.id,
                        isSaving =
                            false,
                        isRecordReady =
                            true,
                        successMessage =
                            if (wasExisting) {
                                "돌봄 기록이 수정되었습니다."
                            } else {
                                "돌봄 기록이 저장되었습니다."
                            },
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isSaving =
                            false,
                        errorMessage =
                            exception
                                .toSaveMessage(),
                        successMessage =
                            null,
                    )
                }
                
                if (
                    exception is HttpException &&
                    exception.code() == 409
                ) {
                    loadAssignments()
                }
            }
        }
    }

    private fun loadSelectedRecord() {
        recordLoadJob
            ?.cancel()

        val assignment =
            _uiState.value
                .selectedAssignment

        val careDate =
            _uiState.value
                .careDate

        if (
            assignment == null ||
            careDate == null
        ) {
            return
        }

        recordLoadJob =
            viewModelScope.launch {
                _uiState.update {
                    it.copy(
                        isLoadingRecord =
                            true,
                        isRecordReady =
                            false,
                        errorMessage =
                            null,
                        successMessage =
                            null,
                        noticeMessage =
                            null,
                    )
                }

                try {
                    val record =
                        careRecordRepository
                            .getDailyCareRecord(
                                assignmentId =
                                    assignment.id,
                                careDate =
                                    careDate
                                        .toString(),
                            )

                    val form =
                        record.toForm()

                    _uiState.update {
                        it.copy(
                            form =
                                form,
                            savedForm =
                                form,
                            loadedRecordId =
                                record.id,
                            isLoadingRecord =
                                false,
                            isRecordReady =
                                true,
                            noticeMessage =
                                if (
                                    assignment
                                        .isCompletionRequested
                                ) {
                                    "돌봄 완료 요청이 접수되어 기존 기록은 조회만 할 수 있습니다."
                                } else {
                                    "기존 돌봄 기록을 불러왔습니다. 내용을 수정한 뒤 다시 저장할 수 있습니다."
                                },
                        )
                    }
                } catch (
                    exception:
                        HttpException
                ) {
                    if (
                        exception.code() ==
                        404
                    ) {
                        val emptyForm =
                            createEmptyDailyRecordForm()

                        _uiState.update {
                            it.copy(
                                form =
                                    emptyForm,
                                savedForm =
                                    emptyForm,
                                loadedRecordId =
                                    null,
                                isLoadingRecord =
                                    false,
                                isRecordReady =
                                    true,
                                noticeMessage =
                                    if (
                                        assignment
                                            .isCompletionRequested
                                    ) {
                                        "이 날짜에 작성된 돌봄 기록이 없습니다. 돌봄 완료 요청 이후에는 새 기록을 작성할 수 없습니다."
                                    } else {
                                        "이 날짜에 작성된 돌봄 기록이 없습니다. 새 기록을 작성할 수 있습니다."
                                    },
                            )
                        }
                    } else {
                        _uiState.update {
                            it.copy(
                                isLoadingRecord =
                                    false,
                                isRecordReady =
                                    false,
                                errorMessage =
                                    exception
                                        .toLoadMessage(),
                            )
                        }
                    }
                } catch (
                    exception: Exception
                ) {
                    _uiState.update {
                        it.copy(
                            isLoadingRecord =
                                false,
                            isRecordReady =
                                false,
                            errorMessage =
                                exception
                                    .toLoadMessage(),
                        )
                    }
                }
            }
    }

    private fun updateForm(
        transform:
            (
                CaregiverDailyRecordForm,
            ) ->
            CaregiverDailyRecordForm,
    ) {
        val state =
            _uiState.value

        if (
            !state.isRecordReady ||
            !state.canEditSelectedRecord ||
            state.isLoadingRecord ||
            state.isSaving
        ) {
            return
        }

        _uiState.update {
            it.copy(
                form =
                    transform(
                        it.form,
                    ),
                successMessage =
                    null,
                errorMessage =
                    null,
            )
        }
    }

    private fun DailyCareRecord
        .toForm():
        CaregiverDailyRecordForm {
        val defaultChecklist =
            createEmptyDailyRecordForm()
                .checklist

        val defaultMeals =
            createEmptyDailyRecordForm()
                .meals

        return CaregiverDailyRecordForm(
            checklist =
                defaultChecklist +
                    checklist,
            observation =
                observation,
            meals =
                defaultMeals +
                    meals,
            bowelSleep =
                bowelSleep,
            handover =
                handover,
        )
    }

    private fun CaregiverAssignment
        .resolveCareDate(
            preferredDate: LocalDate,
            today: LocalDate,
        ): LocalDate? {
        val start =
            startDate
                .toLocalDateOrNull()
                ?: return null

        val end =
            endDate
                .toLocalDateOrNull()
                ?: return null

        val latestDate =
            if (end.isBefore(today)) {
                end
            } else {
                today
            }

        if (start.isAfter(latestDate)) {
            return null
        }

        return when {
            preferredDate.isBefore(start) ->
                start

            preferredDate.isAfter(
                latestDate,
            ) ->
                latestDate

            else ->
                preferredDate
        }
    }

    private fun String.toLocalDateOrNull():
        LocalDate? {
        return try {
            LocalDate.parse(this)
        } catch (
            _: Exception
        ) {
            null
        }
    }

    private fun Exception.toLoadMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
                    401, 403 ->
                        "돌봄 기록을 조회할 권한이 없습니다."

                    404 ->
                        "선택한 날짜의 돌봄 기록이 없습니다."

                    else ->
                        "돌봄 기록을 불러오지 못했습니다."
                }

            else ->
                "돌봄 기록을 처리하는 중 오류가 발생했습니다."
        }
    }

    private fun Exception.toSaveMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
                    401, 403 ->
                        "돌봄 기록을 저장할 권한이 없습니다."

                    404 ->
                        "진행 중인 배정 정보를 찾을 수 없습니다."

                    409 ->
                        "배정 상태가 변경되었거나 돌봄 완료 요청이 접수되어 기록을 저장할 수 없습니다. 최신 상태를 다시 확인해 주세요."

                    else ->
                        "돌봄 기록을 저장하지 못했습니다."
                }

            else ->
                "돌봄 기록 저장 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val assignmentRepository:
            CaregiverAssignmentRepository,
        private val careRecordRepository:
            CaregiverCareRecordRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    CaregiverDailyRecordViewModel::
                        class.java,
                )
            ) {
                return CaregiverDailyRecordViewModel(
                    assignmentRepository =
                        assignmentRepository,
                    careRecordRepository =
                        careRecordRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}