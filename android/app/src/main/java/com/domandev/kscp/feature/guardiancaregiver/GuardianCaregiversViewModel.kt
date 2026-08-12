package com.domandev.kscp.feature.guardiancaregiver

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianCaregiverAssignmentInput
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

private val assignmentWorkDayOrder =
    listOf(
        "MON",
        "TUE",
        "WED",
        "THU",
        "FRI",
        "SAT",
        "SUN",
    )

class GuardianCaregiversViewModel(
    private val repository:
        GuardianCaregiverRepository,

    private val patientRepository:
        GuardianPatientRepository,

    private val surveyRepository:
        GuardianSurveyRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            GuardianCaregiversUiState(),
        )

    val uiState:
        StateFlow<GuardianCaregiversUiState> =
        _uiState.asStateFlow()

    init {
        loadCaregivers()
        loadAssignments()
    }

    fun loadCaregivers() {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                )
            }

            try {
                val caregivers =
                    repository
                        .getAvailableCaregivers()

                _uiState.update {
                    it.copy(
                        caregivers =
                            caregivers,

                        isLoading =
                            false,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading =
                            false,

                        errorMessage =
                            exception
                                .toCaregiverLoadMessage(),
                    )
                }
            }
        }
    }

    fun loadAssignments() {
        if (
            _uiState.value
                .isAssignmentsLoading
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isAssignmentsLoading =
                        true,

                    assignmentListErrorMessage =
                        null,
                )
            }

            try {
                val assignments =
                    repository
                        .getMyAssignments()
                        .sortedByDescending {
                            it.requestedAt
                        }

                _uiState.update {
                    it.copy(
                        assignments =
                            assignments,

                        isAssignmentsLoading =
                            false,

                        assignmentListErrorMessage =
                            null,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isAssignmentsLoading =
                            false,

                        assignmentListErrorMessage =
                            exception
                                .toAssignmentListMessage(),
                    )
                }
            }
        }
    }

    fun openCaregiverDetail(
        caregiverId: String,
    ) {
        if (
            _uiState.value
                .isDetailLoading
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    selectedCaregiver =
                        null,

                    selectedReviews =
                        null,

                    isDetailLoading =
                        true,

                    detailErrorMessage =
                        null,

                    reviewErrorMessage =
                        null,
                )
            }

            try {
                val caregiver =
                    repository
                        .getCaregiver(
                            caregiverId,
                        )

                _uiState.update {
                    it.copy(
                        selectedCaregiver =
                            caregiver,
                    )
                }

                try {
                    val reviews =
                        repository
                            .getCaregiverReviews(
                                caregiverId,
                            )

                    _uiState.update {
                        it.copy(
                            selectedReviews =
                                reviews,

                            isDetailLoading =
                                false,
                        )
                    }
                } catch (
                    exception: Exception
                ) {
                    _uiState.update {
                        it.copy(
                            isDetailLoading =
                                false,

                            reviewErrorMessage =
                                exception
                                    .toReviewLoadMessage(),
                        )
                    }
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isDetailLoading =
                            false,

                        detailErrorMessage =
                            exception
                                .toCaregiverDetailMessage(),
                    )
                }
            }
        }
    }

    fun closeCaregiverDetail() {
        if (
            _uiState.value
                .isDetailLoading
        ) {
            return
        }

        _uiState.update {
            it.copy(
                selectedCaregiver =
                    null,

                selectedReviews =
                    null,

                detailErrorMessage =
                    null,

                reviewErrorMessage =
                    null,
            )
        }
    }

    fun openAssignment(
        caregiverId: String,
    ) {
        val caregiver =
            _uiState.value
                .caregivers
                .firstOrNull {
                    it.id ==
                        caregiverId
                }
                ?: return

        _uiState.update {
            it.copy(
                isAssignmentDialogOpen =
                    true,

                assignmentCaregiver =
                    caregiver,

                assignmentPatients =
                    emptyList(),

                approvedSchedules =
                    emptyList(),

                selectedPatientId =
                    null,

                hourlyRate =
                    caregiver
                        .baseHourlyRate
                        .toAssignmentRateInput(),

                startDate =
                    "",

                endDate =
                    "",

                workDays =
                    emptySet(),

                dailyStartTime =
                    "",

                dailyEndTime =
                    "",

                memo =
                    "",

                isAssignmentDataLoading =
                    true,

                showAssignmentValidation =
                    false,

                assignmentErrorMessage =
                    null,

                assignmentSuccessMessage =
                    null,
            )
        }

        viewModelScope.launch {
            try {
                val patients =
                    patientRepository
                        .getPatients()

                val approvedSchedules =
                    surveyRepository
                        .getMyApprovedAiSchedules()

                _uiState.update {
                    it.copy(
                        assignmentPatients =
                            patients,

                        approvedSchedules =
                            approvedSchedules,

                        isAssignmentDataLoading =
                            false,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isAssignmentDataLoading =
                            false,

                        assignmentErrorMessage =
                            exception
                                .toAssignmentDataMessage(),
                    )
                }
            }
        }
    }

    fun closeAssignment() {
        if (
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                isAssignmentDialogOpen =
                    false,

                assignmentCaregiver =
                    null,

                assignmentPatients =
                    emptyList(),

                approvedSchedules =
                    emptyList(),

                selectedPatientId =
                    null,

                hourlyRate =
                    "",

                startDate =
                    "",

                endDate =
                    "",

                workDays =
                    emptySet(),

                dailyStartTime =
                    "",

                dailyEndTime =
                    "",

                memo =
                    "",

                isAssignmentDataLoading =
                    false,

                showAssignmentValidation =
                    false,

                assignmentErrorMessage =
                    null,
            )
        }
    }

    fun selectAssignmentPatient(
        patientId: String,
    ) {
        if (
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                selectedPatientId =
                    patientId,

                assignmentErrorMessage =
                    null,
            )
        }
    }

    fun updateHourlyRate(
        value: String,
    ) {
        if (
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                hourlyRate =
                    value
                        .normalizeDecimalInput(),

                assignmentErrorMessage =
                    null,
            )
        }
    }

    fun updateStartDate(
        value: String,
    ) {
        if (
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                startDate =
                    value
                        .filter {
                            character ->

                            character.isDigit() ||
                                character == '-'
                        }
                        .take(10),

                assignmentErrorMessage =
                    null,
            )
        }
    }

    fun updateEndDate(
        value: String,
    ) {
        if (
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                endDate =
                    value
                        .filter {
                            character ->

                            character.isDigit() ||
                                character == '-'
                        }
                        .take(10),

                assignmentErrorMessage =
                    null,
            )
        }
    }

    fun toggleWorkDay(
        day: String,
    ) {
        if (
            day !in
            assignmentWorkDayOrder ||
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            state ->

            val updatedDays =
                state.workDays
                    .toMutableSet()
                    .apply {
                        if (
                            contains(day)
                        ) {
                            remove(day)
                        } else {
                            add(day)
                        }
                    }
                    .toSet()

            state.copy(
                workDays =
                    updatedDays,

                assignmentErrorMessage =
                    null,
            )
        }
    }

    fun updateMemo(
        value: String,
    ) {
        if (
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                memo =
                    value,

                assignmentErrorMessage =
                    null,
            )
        }
    }

    fun submitAssignment() {
        var state =
            _uiState.value

        if (
            state.isSubmittingAssignment ||
            state.isAssignmentDataLoading
        ) {
            return
        }

        _uiState.update {
            it.copy(
                showAssignmentValidation =
                    true,

                assignmentErrorMessage =
                    null,
            )
        }

        state =
            _uiState.value

        val validationMessage =
            state.assignmentValidationMessage

        if (
            validationMessage != null
        ) {
            return
        }

        val caregiver =
            state.assignmentCaregiver
                ?: return

        val patient =
            state.selectedPatient
                ?: return

        val schedule =
            state.latestApprovedSchedule
                ?: return

        val hourlyRate =
            state.hourlyRateValue
                ?: return

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSubmittingAssignment =
                        true,

                    assignmentErrorMessage =
                        null,
                )
            }

            try {
                val result =
                    repository
                        .createAssignment(
                            GuardianCaregiverAssignmentInput(
                                patientId =
                                    patient.id,

                                reportRevisionId =
                                    schedule.id,

                                caregiverId =
                                    caregiver.id,

                                hourlyRate =
                                    hourlyRate,

                                startDate =
                                    state.startDate.trim(),

                                endDate =
                                    state.endDate.trim(),

                                workDays =
                                    state.workDays
                                        .sortedBy {
                                            assignmentWorkDayOrder
                                                .indexOf(it)
                                        },

                                dailyStartTime =
                                    state.dailyStartTime
                                        .trim()
                                        .takeIf {
                                            it.isNotBlank()
                                        },

                                dailyEndTime =
                                    state.dailyEndTime
                                        .trim()
                                        .takeIf {
                                            it.isNotBlank()
                                        },

                                memo =
                                    state.memo
                                        .trim()
                                        .takeIf {
                                            it.isNotBlank()
                                        },
                            ),
                        )

                _uiState.update {
                    it.copy(
                        isAssignmentDialogOpen =
                            false,

                        assignmentCaregiver =
                            null,

                        assignmentPatients =
                            emptyList(),

                        approvedSchedules =
                            emptyList(),

                        selectedPatientId =
                            null,

                        hourlyRate =
                            "",

                        startDate =
                            "",

                        endDate =
                            "",

                        workDays =
                            emptySet(),

                        dailyStartTime =
                            "",

                        dailyEndTime =
                            "",

                        memo =
                            "",

                        isSubmittingAssignment =
                            false,

                        showAssignmentValidation =
                            false,

                        assignmentErrorMessage =
                            null,

                        assignmentSuccessMessage =
                            "${patient.name} 환자의 배정 요청을 ${caregiver.name} 간병인에게 전송했습니다. 상태: ${result.status}",
                    )
                }
                loadAssignments()
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isSubmittingAssignment =
                            false,

                        assignmentErrorMessage =
                            exception
                                .toAssignmentRequestMessage(),
                    )
                }
            }
        }
    }

    fun cancelAssignment(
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

        /*
        * 백엔드는 ACTIVE도 취소 가능하지만
        * 현재 웹 보호자 UI와 동일하게
        * REQUESTED / ACCEPTED만 노출한다.
        */
        if (
            !assignment
                .canCancelOnGuardianUi ||
            _uiState.value
                .cancellingAssignmentId !=
            null
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    cancellingAssignmentId =
                        assignmentId,

                    assignmentActionMessage =
                        null,
                )
            }

            try {
                val cancelled =
                    repository
                        .cancelAssignment(
                            assignmentId =
                                assignmentId,
                        )

                _uiState.update {
                    it.copy(
                        assignments =
                            it.assignments
                                .map {
                                    current ->

                                    if (
                                        current.id ==
                                        cancelled.id
                                    ) {
                                        cancelled
                                    } else {
                                        current
                                    }
                                },

                        cancellingAssignmentId =
                            null,

                        assignmentActionMessage =
                            "배정 요청을 취소했습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        cancellingAssignmentId =
                            null,

                        assignmentActionMessage =
                            exception
                                .toAssignmentCancelMessage(),
                    )
                }

                if (
                    exception is
                        HttpException &&
                    exception.code() ==
                    409
                ) {
                    loadAssignments()
                }
            }
        }
    }

    fun openCompletion(
        assignmentId:
            String,
    ) {
        val assignment =
            _uiState.value
                .assignments
                .firstOrNull {
                    it.id ==
                        assignmentId
                }
                ?: return

        if (
            !assignment
                .canCompleteOnGuardianUi ||
            _uiState.value
                .isCompletingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                completionTarget =
                    assignment,

                completionRating =
                    0,

                completionComment =
                    "",

                completionErrorMessage =
                    null,

                assignmentActionMessage =
                    null,
            )
        }
    }

    fun closeCompletion() {
        if (
            _uiState.value
                .isCompletingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                completionTarget =
                    null,

                completionRating =
                    0,

                completionComment =
                    "",

                completionErrorMessage =
                    null,
            )
        }
    }

    fun selectCompletionRating(
        rating:
            Int,
    ) {
        if (
            rating !in
            1..5 ||
            _uiState.value
                .isCompletingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                completionRating =
                    rating,

                completionErrorMessage =
                    null,
            )
        }
    }

    fun updateCompletionComment(
        value:
            String,
    ) {
        if (
            _uiState.value
                .isCompletingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                completionComment =
                    value.take(
                        1000,
                    ),

                completionErrorMessage =
                    null,
            )
        }
    }

    fun submitCompletion() {
        val state =
            _uiState.value

        val assignment =
            state.completionTarget
                ?: return

        if (
            state.isCompletingAssignment
        ) {
            return
        }

        if (
            !assignment
                .canCompleteOnGuardianUi
        ) {
            _uiState.update {
                it.copy(
                    completionErrorMessage =
                        "현재 배정 상태에서는 돌봄 완료를 확정할 수 없습니다.",
                )
            }

            return
        }

        if (
            state.completionRating !in
            1..5
        ) {
            _uiState.update {
                it.copy(
                    completionErrorMessage =
                        "별점을 1점 이상 선택해 주세요.",
                )
            }

            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isCompletingAssignment =
                        true,

                    completionErrorMessage =
                        null,
                )
            }

            try {
                val completed =
                    repository
                        .completeAssignment(
                            assignmentId =
                                assignment.id,

                            rating =
                                state
                                    .completionRating,

                            comment =
                                state
                                    .completionComment,
                        )

                _uiState.update {
                    it.copy(
                        assignments =
                            it.assignments
                                .map {
                                    current ->

                                    if (
                                        current.id ==
                                        completed.id
                                    ) {
                                        completed
                                    } else {
                                        current
                                    }
                                },

                        completionTarget =
                            null,

                        completionRating =
                            0,

                        completionComment =
                            "",

                        isCompletingAssignment =
                            false,

                        completionErrorMessage =
                            null,

                        assignmentActionMessage =
                            "돌봄 완료가 확정되었습니다. ${assignment.caregiverName} 간병인에 대한 리뷰가 등록되었습니다.",
                    )
                }

                /*
                * 완료 처리 시 백엔드가
                * 간병인 평균 별점과 리뷰 수를
                * 재계산하므로 목록도 다시 조회한다.
                */
                loadCaregivers()

            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isCompletingAssignment =
                            false,

                        completionErrorMessage =
                            exception
                                .toCompletionMessage(),
                    )
                }

                if (
                    exception is
                        HttpException &&
                    exception.code() ==
                    409
                ) {
                    loadAssignments()
                }
            }
        }
    }

    fun openCompletedHistory(
        assignmentId:
            String,
    ) {
        val state =
            _uiState.value

        val assignment =
            state.assignments
                .firstOrNull {
                    it.id ==
                        assignmentId
                }
                ?: return

        if (
            assignment.status !=
            "COMPLETED" ||
            state.isCompletedHistoryLoading
        ) {
            return
        }

        _uiState.update {
            it.copy(
                completedHistoryTargetAssignmentId =
                    assignmentId,

                completedHistory =
                    null,

                isCompletedHistoryLoading =
                    true,

                completedHistoryErrorMessage =
                    null,
            )
        }

        viewModelScope.launch {
            try {
                val history =
                    repository
                        .getCompletedCareHistory(
                            assignmentId =
                                assignmentId,
                        )

                _uiState.update {
                    current ->

                    if (
                        current
                            .completedHistoryTargetAssignmentId !=
                        assignmentId
                    ) {
                        current
                    } else {
                        current.copy(
                            completedHistory =
                                history,

                            isCompletedHistoryLoading =
                                false,

                            completedHistoryErrorMessage =
                                null,
                        )
                    }
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    current ->

                    if (
                        current
                            .completedHistoryTargetAssignmentId !=
                        assignmentId
                    ) {
                        current
                    } else {
                        current.copy(
                            isCompletedHistoryLoading =
                                false,

                            completedHistoryErrorMessage =
                                exception
                                    .toCompletedHistoryMessage(),
                        )
                    }
                }
            }
        }
    }

    fun closeCompletedHistory() {
        _uiState.update {
            it.copy(
                completedHistoryTargetAssignmentId =
                    null,

                completedHistory =
                    null,

                isCompletedHistoryLoading =
                    false,

                completedHistoryErrorMessage =
                    null,
            )
        }
    }

    fun updateDailyStartTime(
        value: String,
    ) {
        if (
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                dailyStartTime =
                    value
                        .normalizeAssignmentTimeInput(),

                assignmentErrorMessage =
                    null,
            )
        }
    }

    fun updateDailyEndTime(
        value: String,
    ) {
        if (
            _uiState.value
                .isSubmittingAssignment
        ) {
            return
        }

        _uiState.update {
            it.copy(
                dailyEndTime =
                    value
                        .normalizeAssignmentTimeInput(),

                assignmentErrorMessage =
                    null,
            )
        }
    }

    class Factory(
        private val repository:
            GuardianCaregiverRepository,

        private val patientRepository:
            GuardianPatientRepository,

        private val surveyRepository:
            GuardianSurveyRepository,
    ) : ViewModelProvider.Factory {

        @Suppress(
            "UNCHECKED_CAST",
        )
        override fun <T : ViewModel>
            create(
                modelClass: Class<T>,
            ): T {

            if (
                modelClass
                    .isAssignableFrom(
                        GuardianCaregiversViewModel::
                            class.java,
                    )
            ) {
                return GuardianCaregiversViewModel(
                    repository =
                        repository,

                    patientRepository =
                        patientRepository,

                    surveyRepository =
                        surveyRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}

private fun String
    .normalizeAssignmentTimeInput():
    String {

    return filter {
        character ->

        character.isDigit() ||
            character == ':'
    }.take(5)
}

private fun String.toAssignmentRateInput():
    String {

    val value =
        toDoubleOrNull()
            ?: return ""

    if (
        !value.isFinite() ||
        value <= 0.0
    ) {
        return ""
    }

    return if (
        value % 1.0 ==
        0.0
    ) {
        value
            .toLong()
            .toString()
    } else {
        value.toString()
    }
}

private fun String.normalizeDecimalInput():
    String {

    val filtered =
        filter {
            character ->

            character.isDigit() ||
                character == '.'
        }

    val firstDotIndex =
        filtered.indexOf('.')

    if (
        firstDotIndex < 0
    ) {
        return filtered
    }

    val beforeDot =
        filtered.substring(
            0,
            firstDotIndex,
        )

    val afterDot =
        filtered
            .substring(
                firstDotIndex + 1,
            )
            .replace(
                ".",
                "",
            )

    return "${beforeDot}.${afterDot}"
}

private fun Exception
    .toCaregiverLoadMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "간병인 목록을 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "로그인 정보가 만료되었거나 간병인 목록을 조회할 권한이 없습니다."

                else ->
                    "간병인 목록을 불러오지 못했습니다."
            }

        else ->
            "간병인 목록을 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toCaregiverDetailMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "간병인 상세 정보를 불러올 수 없습니다."

        is HttpException ->
            when (
                code()
            ) {
                404 ->
                    "현재 신청 가능한 간병인이 아닙니다."

                401, 403 ->
                    "간병인 상세 정보를 조회할 권한이 없습니다."

                else ->
                    "간병인 상세 정보를 불러오지 못했습니다."
            }

        else ->
            "간병인 상세 정보를 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toReviewLoadMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "리뷰 정보를 불러올 수 없습니다."

        is HttpException ->
            when (
                code()
            ) {
                404 ->
                    "간병인 리뷰 정보를 찾을 수 없습니다."

                else ->
                    "리뷰 정보를 불러오지 못했습니다."
            }

        else ->
            "리뷰 정보를 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toAssignmentDataMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "환자 또는 승인된 AI 케어 스케줄 정보를 불러올 수 없습니다."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "배정 정보를 조회할 권한이 없거나 로그인 정보가 만료되었습니다."

                else ->
                    "배정에 필요한 정보를 불러오지 못했습니다."
            }

        else ->
            "배정에 필요한 정보를 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toAssignmentRequestMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "배정 요청을 전송할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                400, 422 ->
                    "배정 기간, 시급 또는 입력 정보를 다시 확인해 주세요."

                401, 403 ->
                    "배정 요청 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "환자, 간병인 또는 최종 승인 AI 케어 스케줄을 찾을 수 없습니다."

                409 ->
                    "이미 활성화된 배정이 있거나 선택한 기간의 케어 시간이 해당 간병인의 다른 확정 일정과 겹칩니다."

                else ->
                    "간병인 배정 요청을 처리하지 못했습니다."
            }

        else ->
            "간병인 배정 요청 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toAssignmentListMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "배정 현황을 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "배정 현황을 조회할 권한이 없거나 로그인 정보가 만료되었습니다."

                else ->
                    "배정 현황을 불러오지 못했습니다."
            }

        else ->
            "배정 현황을 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toAssignmentCancelMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "배정 취소를 처리할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "배정을 취소할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "취소할 배정 정보를 찾을 수 없습니다."

                409 ->
                    "배정 상태가 변경되어 현재 취소할 수 없습니다. 최신 상태를 다시 확인합니다."

                else ->
                    "배정 취소를 처리하지 못했습니다."
            }

        else ->
            "배정 취소 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toCompletionMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "돌봄 완료를 처리할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                400, 422 ->
                    "별점 또는 후기 내용을 다시 확인해 주세요."

                401, 403 ->
                    "돌봄 완료 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "완료할 배정 정보를 찾을 수 없습니다."

                409 ->
                    "이미 완료되었거나 간병인의 완료 요청 상태가 변경되었습니다. 최신 배정 상태를 확인해 주세요."

                else ->
                    "돌봄 완료 처리에 실패했습니다."
            }

        else ->
            "돌봄 완료 처리 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toCompletedHistoryMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "완료된 돌봄 이력을 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "완료된 돌봄 이력을 조회할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "완료된 돌봄 이력을 찾을 수 없습니다."

                else ->
                    "완료된 돌봄 이력을 불러오지 못했습니다."
            }

        else ->
            "완료된 돌봄 이력을 불러오는 중 오류가 발생했습니다."
    }
}