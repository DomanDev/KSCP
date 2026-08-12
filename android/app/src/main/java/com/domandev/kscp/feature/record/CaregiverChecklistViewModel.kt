package com.domandev.kscp.feature.record

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.StoredScheduleChecklist
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import java.io.IOException
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.CancellationException
import retrofit2.HttpException

class CaregiverChecklistViewModel(
    private val assignmentRepository:
        CaregiverAssignmentRepository,
    private val patientRepository:
        CaregiverPatientRepository,
    private val careRecordRepository:
        CaregiverCareRecordRepository,
    private val careDateProvider:
        () -> LocalDate = {
            LocalDate.now(
                ZoneId.of(
                    "Asia/Seoul",
                ),
            )
        },
) : ViewModel() {

    private val careDate =
        careDateProvider()

    private var checklistLoadJob:
        Job? =
        null

    private val _uiState =
        MutableStateFlow(
            CaregiverChecklistUiState(
                careDate =
                    careDate,
            ),
        )

    val uiState:
        StateFlow<
            CaregiverChecklistUiState
        > =
        _uiState.asStateFlow()

    init {
        loadPatients()
    }

    fun loadPatients() {
        if (_uiState.value.isLoading) {
            return
        }

        checklistLoadJob
            ?.cancel()

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                    saveMessage = null,
                    saveErrorMessage = null,
                )
            }

            try {
                val result =
                    assignmentRepository
                        .getAssignedSchedules()

                val birthDateByPatientId =
                    try {
                        patientRepository
                            .getAssignedPatients()
                            .associate {
                                patient ->

                                patient.patientId to
                                    patient.birthDate
                            }
                    } catch (
                        exception:
                            CancellationException
                    ) {
                        throw exception
                    } catch (
                        _: Exception
                    ) {
                        /*
                        * 환자 상세 조회가 실패하더라도
                        * 체크리스트 자체는 계속 표시한다.
                        */
                        emptyMap()
                    }

                val patients =
                    buildCaregiverChecklistPatients(
                        schedules =
                            result.schedules,
                        careDate =
                            careDate,
                    ).map {
                        patient ->

                        patient.copy(
                            birthDate =
                                birthDateByPatientId[
                                    patient.patientId
                                ],
                        )
                    }

                val currentSelection =
                    _uiState.value
                        .selectedAssignmentId

                val selectedId =
                    currentSelection
                        ?.takeIf {
                            selectedId ->

                            patients.any {
                                it.assignmentId ==
                                    selectedId
                            }
                        }
                        ?: patients
                            .firstOrNull {
                                it.canEdit
                            }
                            ?.assignmentId
                        ?: patients
                            .firstOrNull()
                            ?.assignmentId

                _uiState.update {
                    it.copy(
                        patients =
                            patients,
                        selectedAssignmentId =
                            selectedId,
                        checkedItemIds =
                            emptySet(),
                        savedCheckedItemIds =
                            emptySet(),
                        missingScheduleCount =
                            result
                                .missingScheduleCount,
                        isLoading = false,
                        hasLoaded = true,
                        errorMessage = null,
                    )
                }

                val selectedPatient =
                    patients.firstOrNull {
                        it.assignmentId ==
                            selectedId
                    }

                loadStoredChecklist(
                    selectedPatient,
                )
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        hasLoaded = true,
                        errorMessage =
                            exception
                                .toLoadMessage(),
                    )
                }
            }
        }
    }

    fun selectPatient(
        assignmentId: String,
    ) {
        val patient =
            _uiState.value
                .patients
                .firstOrNull {
                    it.assignmentId ==
                        assignmentId
                }
                ?: return

        _uiState.update {
            it.copy(
                selectedAssignmentId =
                    assignmentId,
                checkedItemIds =
                    emptySet(),
                savedCheckedItemIds =
                    emptySet(),
                saveMessage =
                    null,
                saveErrorMessage =
                    null,
            )
        }

        loadStoredChecklist(
            patient,
        )
    }

    fun toggleItem(
        itemId: String,
    ) {
        val currentState =
            _uiState.value

        val patient =
            currentState
                .selectedPatient
                ?: return

        if (
            !patient.canEdit ||
            currentState
                .isChecklistLoading ||
            currentState.isSaving
        ) {
            return
        }

        if (
            patient.items.none {
                it.id == itemId
            }
        ) {
            return
        }

        val updatedIds =
            currentState
                .checkedItemIds
                .toMutableSet()
                .apply {
                    if (contains(itemId)) {
                        remove(itemId)
                    } else {
                        add(itemId)
                    }
                }
                .toSet()

        _uiState.update {
            it.copy(
                checkedItemIds =
                    updatedIds,
                saveMessage =
                    null,
                saveErrorMessage =
                    null,
            )
        }
    }

    fun saveChecklist() {
        val currentState =
            _uiState.value

        val patient =
            currentState
                .selectedPatient

        if (patient == null) {
            showSaveError(
                "저장할 담당 환자를 선택해 주세요.",
            )
            return
        }

        if (
            !patient.canEdit
        ) {
            showSaveError(
                if (
                    patient
                        .isCompletionLocked
                ) {
                    "돌봄 완료 요청이 접수되어 체크리스트를 더 이상 수정하거나 저장할 수 없습니다."
                } else {
                    "돌봄 진행 중인 환자의 체크리스트만 저장할 수 있습니다."
                },
            )

            return
        }

        if (patient.items.isEmpty()) {
            showSaveError(
                "오늘 저장할 체크 항목이 없습니다.",
            )
            return
        }

        if (currentState.isSaving) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSaving = true,
                    saveMessage = null,
                    saveErrorMessage = null,
                )
            }

            try {
                val stored =
                    careRecordRepository
                        .saveDailyScheduleChecklist(
                            assignmentId =
                                patient
                                    .assignmentId,
                            careDate =
                                careDate
                                    .toString(),
                            reportRevisionId =
                                patient
                                    .reportRevisionId,
                            itemIds =
                                patient.items
                                    .map {
                                        it.id
                                    },
                            checkedItemIds =
                                _uiState.value
                                    .checkedItemIds
                                    .toList(),
                        )

                val checkedIds =
                    stored.validCheckedIds(
                        patient,
                    )

                _uiState.update {
                    it.copy(
                        checkedItemIds =
                            checkedIds,
                        savedCheckedItemIds =
                            checkedIds,
                        isSaving = false,
                        saveMessage =
                            "오늘의 체크리스트를 저장했습니다.",
                        saveErrorMessage =
                            null,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isSaving = false,
                        saveMessage = null,
                        saveErrorMessage =
                            exception
                                .toSaveMessage(),
                    )
                }
                if (
                    exception is HttpException &&
                    exception.code() == 409
                ) {
                    loadPatients()
                }
            }
        }
    }

    private fun loadStoredChecklist(
        patient:
            CaregiverChecklistPatient?,
    ) {
        checklistLoadJob
            ?.cancel()

        if (patient == null) {
            _uiState.update {
                it.copy(
                    isChecklistLoading =
                        false,
                    checkedItemIds =
                        emptySet(),
                    savedCheckedItemIds =
                        emptySet(),
                )
            }

            return
        }

        checklistLoadJob =
            viewModelScope.launch {
                _uiState.update {
                    it.copy(
                        isChecklistLoading =
                            true,
                        checkedItemIds =
                            emptySet(),
                        savedCheckedItemIds =
                            emptySet(),
                        saveMessage =
                            null,
                        saveErrorMessage =
                            null,
                    )
                }

                val stored =
                    try {
                        careRecordRepository
                            .getDailyScheduleChecklist(
                                assignmentId =
                                    patient
                                        .assignmentId,
                                careDate =
                                    careDate
                                        .toString(),
                            )
                    } catch (
                        exception:
                            HttpException
                    ) {
                        if (
                            exception.code() ==
                            404
                        ) {
                            StoredScheduleChecklist()
                        } else {
                            throw exception
                        }
                    }

                val checkedIds =
                    stored.validCheckedIds(
                        patient,
                    )

                if (
                    _uiState.value
                        .selectedAssignmentId ==
                    patient.assignmentId
                ) {
                    _uiState.update {
                        it.copy(
                            isChecklistLoading =
                                false,
                            checkedItemIds =
                                checkedIds,
                            savedCheckedItemIds =
                                checkedIds,
                        )
                    }
                }
            }
    }

    private fun StoredScheduleChecklist
        .validCheckedIds(
            patient:
                CaregiverChecklistPatient,
        ): Set<String> {
        if (
            reportRevisionId !=
            patient.reportRevisionId
        ) {
            return emptySet()
        }

        val currentItemIds =
            patient.items
                .map {
                    it.id
                }
                .toSet()

        return checkedItemIds
            .filter {
                currentItemIds
                    .contains(it)
            }
            .toSet()
    }

    private fun showSaveError(
        message: String,
    ) {
        _uiState.update {
            it.copy(
                saveMessage = null,
                saveErrorMessage =
                    message,
            )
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
                        "로그인 정보가 만료되었거나 체크리스트 조회 권한이 없습니다."

                    404 ->
                        "담당 환자 또는 승인된 케어 계획을 찾을 수 없습니다."

                    else ->
                        "담당 환자의 체크리스트를 불러오지 못했습니다."
                }

            else ->
                "체크리스트를 불러오는 중 오류가 발생했습니다."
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
                        "체크리스트를 저장할 권한이 없습니다."

                    404 ->
                        "담당 환자 또는 오늘의 케어 계획을 찾을 수 없습니다."

                    409 ->
                        "배정 상태나 최종 케어 계획이 변경되었거나 돌봄 완료 요청이 접수되었습니다. 최신 상태를 확인해 주세요."

                    else ->
                        "체크리스트를 저장하지 못했습니다."
                }

            else ->
                "체크리스트 저장 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val assignmentRepository:
            CaregiverAssignmentRepository,
        private val patientRepository:
            CaregiverPatientRepository,
        private val careRecordRepository:
            CaregiverCareRecordRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    CaregiverChecklistViewModel::
                        class.java,
                )
            ) {
                return CaregiverChecklistViewModel(
                    assignmentRepository =
                        assignmentRepository,
                    patientRepository =
                        patientRepository,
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