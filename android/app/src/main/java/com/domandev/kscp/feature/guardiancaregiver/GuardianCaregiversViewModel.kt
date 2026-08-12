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