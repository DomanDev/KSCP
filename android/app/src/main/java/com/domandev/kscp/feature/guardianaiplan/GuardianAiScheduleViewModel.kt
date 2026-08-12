package com.domandev.kscp.feature.guardianaiplan

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class GuardianAiScheduleViewModel(
    private val patientRepository:
        GuardianPatientRepository,

    private val surveyRepository:
        GuardianSurveyRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            GuardianAiScheduleUiState(),
        )

    val uiState:
        StateFlow<GuardianAiScheduleUiState> =
        _uiState.asStateFlow()

    init {
        loadInitialData()
    }

    fun loadData() {
        if (
            _uiState.value.isLoading
        ) {
            return
        }

        loadInitialData()
    }

    private fun loadInitialData() {
        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                    warningMessage = null,
                    feedbackMessage = null,
                )
            }

            try {
                val patients =
                    patientRepository
                        .getPatients()

                var surveyAvailable =
                    true

                var requestAvailable =
                    true

                var warning:
                    String? = null

                val surveyResponses =
                    try {
                        surveyRepository
                            .getMySurveyResponseSummaries()
                    } catch (
                        _: Exception
                    ) {
                        surveyAvailable =
                            false

                        warning =
                            "일부 설문 또는 AI 상태를 불러오지 못했습니다. 불러오지 못한 기능은 안전을 위해 비활성화합니다."

                        emptyList()
                    }

                val aiRequests =
                    try {
                        surveyRepository
                            .getMyAiRequests()
                    } catch (
                        _: Exception
                    ) {
                        requestAvailable =
                            false

                        warning =
                            "일부 설문 또는 AI 상태를 불러오지 못했습니다. 불러오지 못한 기능은 안전을 위해 비활성화합니다."

                        emptyList()
                    }

                val approvedSchedules =
                    try {
                        surveyRepository
                            .getMyApprovedAiSchedules()
                    } catch (
                        _: Exception
                    ) {
                        warning =
                            "일부 승인 결과 또는 AI 요청 상태를 불러오지 못했습니다."

                        emptyList()
                    }

                val previousPatientId =
                    _uiState.value
                        .selectedPatientId

                val selectedPatientId =
                    previousPatientId
                        ?.takeIf {
                            patientId ->

                            patients.any {
                                it.id ==
                                    patientId
                            }
                        }
                        ?: patients
                            .firstOrNull()
                            ?.id

                val previousScheduleId =
                    _uiState.value
                        .selectedScheduleId

                val selectedScheduleId =
                    previousScheduleId
                        ?.takeIf {
                            scheduleId ->

                            approvedSchedules
                                .any {
                                    it.id ==
                                        scheduleId &&
                                        it.patientId ==
                                        selectedPatientId
                                }
                        }
                        ?: approvedSchedules
                            .firstOrNull {
                                it.patientId ==
                                    selectedPatientId
                            }
                            ?.id

                _uiState.update {
                    it.copy(
                        patients =
                            patients,

                        surveyResponses =
                            surveyResponses,

                        aiRequests =
                            aiRequests,

                        approvedSchedules =
                            approvedSchedules,

                        selectedPatientId =
                            selectedPatientId,

                        selectedScheduleId =
                            selectedScheduleId,

                        selectedView =
                            GuardianAiPlanView
                                .WEEKLY,

                        isLoading =
                            false,

                        isSurveyStateAvailable =
                            surveyAvailable,

                        isAiRequestStateAvailable =
                            requestAvailable,

                        warningMessage =
                            warning,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage =
                            exception
                                .toAiLoadMessage(),
                    )
                }
            }
        }
    }

    fun selectPatient(
        patientId: String,
    ) {
        if (
            _uiState.value
                .isRequesting
        ) {
            return
        }

        val scheduleId =
            _uiState.value
                .approvedSchedules
                .firstOrNull {
                    it.patientId ==
                        patientId
                }
                ?.id

        _uiState.update {
            it.copy(
                selectedPatientId =
                    patientId,

                selectedScheduleId =
                    scheduleId,

                selectedView =
                    GuardianAiPlanView
                        .WEEKLY,

                feedbackMessage =
                    null,
            )
        }
    }

    fun selectSchedule(
        scheduleId: String,
    ) {
        val isValid =
            _uiState.value
                .selectedPatientSchedules
                .any {
                    it.id ==
                        scheduleId
                }

        if (!isValid) {
            return
        }

        _uiState.update {
            it.copy(
                selectedScheduleId =
                    scheduleId,

                selectedView =
                    GuardianAiPlanView
                        .WEEKLY,
            )
        }
    }

    fun selectView(
        view:
            GuardianAiPlanView,
    ) {
        _uiState.update {
            it.copy(
                selectedView =
                    view,
            )
        }
    }

    fun requestSchedule(
        scheduleTypeIds:
            List<String>,
    ) {
        val state =
            _uiState.value

        if (
            !state.canRequestSchedule
        ) {
            return
        }

        val normalizedScheduleTypeIds =
            guardianAiScheduleTypeOptions
                .map {
                    it.id
                }
                .filter {
                    it in
                        scheduleTypeIds
                }

        if (
            normalizedScheduleTypeIds
                .isEmpty()
        ) {
            _uiState.update {
                it.copy(
                    feedbackMessage =
                        "AI 케어 스케줄 유형을 1개 이상 선택해 주세요.",
                )
            }

            return
        }

        val patient =
            state.selectedPatient
                ?: return

        val response =
            state.selectedSurveyResponse
                ?: return

        val selectedTypeLabels =
            guardianAiScheduleTypeOptions
                .filter {
                    it.id in
                        normalizedScheduleTypeIds
                }
                .joinToString(
                    separator =
                        ", ",
                ) {
                    it.title
                }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isRequesting =
                        true,

                    feedbackMessage =
                        null,
                )
            }

            try {
                val created =
                    surveyRepository
                        .requestAiSchedule(
                            responseId =
                                response.id,

                            scheduleTypeIds =
                                normalizedScheduleTypeIds,
                        )

                _uiState.update {
                    it.copy(
                        aiRequests =
                            listOf(
                                created,
                            ) +
                                it.aiRequests
                                    .filterNot {
                                        request ->

                                        request.id ==
                                            created.id
                                    },

                        isRequesting =
                            false,

                        feedbackMessage =
                            "${patient.name} 환자의 AI 케어 스케줄 생성 요청이 접수되었습니다. 선택 유형: ${selectedTypeLabels}",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isRequesting =
                            false,

                        feedbackMessage =
                            exception
                                .toAiRequestMessage(),
                    )
                }

                if (
                    exception is
                        HttpException &&
                    exception.code() ==
                    409
                ) {
                    refreshStatus()
                }
            }
        }
    }

    fun refreshStatus() {
        if (
            _uiState.value
                .isRefreshing ||
            _uiState.value
                .isRequesting
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isRefreshing =
                        true,

                    warningMessage =
                        null,

                    feedbackMessage =
                        null,
                )
            }

            var surveyAvailable =
                true

            var requestAvailable =
                true

            var refreshFailure =
                false

            val surveyResponses =
                try {
                    surveyRepository
                        .getMySurveyResponseSummaries()
                } catch (
                    _: Exception
                ) {
                    surveyAvailable =
                        false

                    refreshFailure =
                        true

                    _uiState.value
                        .surveyResponses
                }

            val aiRequests =
                try {
                    surveyRepository
                        .getMyAiRequests()
                } catch (
                    _: Exception
                ) {
                    requestAvailable =
                        false

                    refreshFailure =
                        true

                    _uiState.value
                        .aiRequests
                }

            val approvedSchedules =
                try {
                    surveyRepository
                        .getMyApprovedAiSchedules()
                } catch (
                    _: Exception
                ) {
                    refreshFailure =
                        true

                    _uiState.value
                        .approvedSchedules
                }

            val patientId =
                _uiState.value
                    .selectedPatientId

            val currentScheduleId =
                _uiState.value
                    .selectedScheduleId

            val selectedScheduleId =
                currentScheduleId
                    ?.takeIf {
                        scheduleId ->

                        approvedSchedules
                            .any {
                                it.id ==
                                    scheduleId &&
                                    it.patientId ==
                                    patientId
                            }
                    }
                    ?: approvedSchedules
                        .firstOrNull {
                            it.patientId ==
                                patientId
                        }
                        ?.id

            _uiState.update {
                it.copy(
                    surveyResponses =
                        surveyResponses,

                    aiRequests =
                        aiRequests,

                    approvedSchedules =
                        approvedSchedules,

                    selectedScheduleId =
                        selectedScheduleId,

                    isRefreshing =
                        false,

                    isSurveyStateAvailable =
                        surveyAvailable,

                    isAiRequestStateAvailable =
                        requestAvailable,

                    warningMessage =
                        if (
                            refreshFailure
                        ) {
                            "일부 최신 상태 또는 승인 결과를 불러오지 못했습니다."
                        } else {
                            null
                        },

                    feedbackMessage =
                        if (
                            refreshFailure
                        ) {
                            "불러올 수 있는 최신 정보만 반영했습니다."
                        } else {
                            "최신 AI 요청 상태와 승인 결과를 불러왔습니다."
                        },
                )
            }
        }
    }

    class Factory(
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
                        GuardianAiScheduleViewModel::
                            class.java,
                    )
            ) {
                return GuardianAiScheduleViewModel(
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

private fun Exception.toAiLoadMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "AI 케어 스케줄 정보를 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "로그인 정보가 만료되었거나 AI 케어 스케줄 정보를 조회할 권한이 없습니다."

                else ->
                    "AI 케어 스케줄 정보를 불러오지 못했습니다."
            }

        else ->
            "AI 케어 스케줄 정보를 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception.toAiRequestMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "AI 케어 스케줄 생성 요청을 처리하지 못했습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "AI 케어 스케줄을 요청할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "요청에 사용할 환자 설문을 찾을 수 없습니다."

                422 ->
                    "선택한 AI 케어 스케줄 유형 정보가 올바르지 않습니다. 유형을 다시 선택해 주세요."

                409 ->
                    "이미 처리 중인 AI 케어 스케줄 요청이 있습니다. 최신 상태를 확인해 주세요."

                else ->
                    "AI 케어 스케줄 생성 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요."
            }

        else ->
            "AI 케어 스케줄 생성 요청 중 오류가 발생했습니다."
    }
}