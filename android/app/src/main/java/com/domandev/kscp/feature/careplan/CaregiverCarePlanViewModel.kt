package com.domandev.kscp.feature.careplan

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverCarePlanViewModel(
    private val assignmentRepository:
        CaregiverAssignmentRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverCarePlanUiState(),
        )

    val uiState:
        StateFlow<
            CaregiverCarePlanUiState
        > =
        _uiState.asStateFlow()

    init {
        loadCarePlans()
    }

    fun loadCarePlans() {
        if (
            _uiState.value.isLoading
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading =
                        true,

                    errorMessage =
                        null,
                )
            }

            try {
                val result =
                    assignmentRepository
                        .getAssignedSchedules()

                val rows =
                    result
                        .schedules
                        .sortedBy {
                            it.assignment
                                .patientName
                        }

                val currentPatientId =
                    _uiState.value
                        .selectedPatientId

                val selectedPatientId =
                    currentPatientId
                        ?.takeIf {
                            patientId ->

                            rows.any {
                                it.assignment
                                    .patientId ==
                                    patientId
                            }
                        }

                _uiState.update {
                    it.copy(
                        rows =
                            rows,

                        selectedPatientId =
                            selectedPatientId,

                        assignedPatientCount =
                            result
                                .assignedPatientCount,

                        missingScheduleCount =
                            result
                                .missingScheduleCount,

                        isLoading =
                            false,

                        hasLoaded =
                            true,

                        errorMessage =
                            null,
                    )
                }
            } catch (
                exception:
                    Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading =
                            false,

                        hasLoaded =
                            true,

                        errorMessage =
                            exception
                                .toUserMessage(),
                    )
                }
            }
        }
    }

    fun selectPatient(
        patientId:
            String,
    ) {
        if (
            _uiState.value.rows.none {
                it.assignment.patientId ==
                    patientId
            }
        ) {
            return
        }

        _uiState.update {
            it.copy(
                selectedPatientId =
                    patientId,
            )
        }
    }

    private fun Exception
        .toUserMessage():
        String {

        return when (
            this
        ) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (
                    code()
                ) {
                    401,
                    403,
                    ->
                        "로그인 정보가 만료되었거나 케어 계획 조회 권한이 없습니다."

                    404 ->
                        "확인할 수 있는 최종 승인 케어 계획이 없습니다."

                    else ->
                        "배정 환자의 케어 계획을 불러오지 못했습니다."
                }

            else ->
                "케어 계획을 불러오는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val assignmentRepository:
            CaregiverAssignmentRepository,
    ) : ViewModelProvider.Factory {

        @Suppress(
            "UNCHECKED_CAST",
        )
        override fun <T : ViewModel>
            create(
                modelClass:
                    Class<T>,
            ): T {

            if (
                modelClass.isAssignableFrom(
                    CaregiverCarePlanViewModel::
                        class.java,
                )
            ) {
                return CaregiverCarePlanViewModel(
                    assignmentRepository =
                        assignmentRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}