package com.domandev.kscp.feature.guardianpatient

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianCaregiverAssignment
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianPatientSurveyDetail
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class GuardianPatientDetailUiState(
    val patient:
        GuardianPatient? = null,

    val survey:
        GuardianPatientSurveyDetail? = null,

    val assignments:
        List<GuardianCaregiverAssignment> =
        emptyList(),

    val currentAssignment:
        GuardianCaregiverAssignment? = null,

    val careStatus:
        String = "REGISTERED",

    val isLoading:
        Boolean = false,

    val hasLoaded:
        Boolean = false,

    val isSurveyDialogOpen:
        Boolean = false,

    val warningMessage:
        String? = null,

    val errorMessage:
        String? = null,
)

class GuardianPatientDetailViewModel(
    private val patientId:
        String,

    private val patientRepository:
        GuardianPatientRepository,

    private val surveyRepository:
        GuardianSurveyRepository,

    private val caregiverRepository:
        GuardianCaregiverRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            GuardianPatientDetailUiState(),
        )

    val uiState:
        StateFlow<GuardianPatientDetailUiState> =
        _uiState.asStateFlow()

    init {
        load()
    }

    fun load() {
        if (
            _uiState.value
                .isLoading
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

                    warningMessage =
                        null,
                )
            }

            val patientResult =
                runCatching {
                    patientRepository
                        .getPatient(
                            patientId,
                        )
                }

            if (
                patientResult.isFailure
            ) {
                _uiState.update {
                    it.copy(
                        isLoading =
                            false,

                        hasLoaded =
                            true,

                        errorMessage =
                            "환자 상세 정보를 불러오지 못했습니다.",
                    )
                }

                return@launch
            }

            val patient =
                patientResult
                    .getOrThrow()

            val surveyResult =
                runCatching {
                    surveyRepository
                        .getPatientSurveyOrNull(
                            patientId,
                        )
                }

            val assignmentResult =
                runCatching {
                    caregiverRepository
                        .getMyAssignments()
                }

            val assignments =
                assignmentResult
                    .getOrDefault(
                        emptyList(),
                    )
                    .filter {
                        it.patientId ==
                            patientId
                    }

            val currentAssignment =
                findCurrentGuardianAssignment(
                    assignments =
                        assignments,

                    patientId =
                        patientId,
                )

            val careStatus =
                resolveGuardianCareStatus(
                    assignments =
                        assignments,

                    patientId =
                        patientId,

                    fallbackStatus =
                        patient.careStatus,
                )

            val warning =
                buildList {
                    if (
                        surveyResult.isFailure
                    ) {
                        add(
                            "설문",
                        )
                    }

                    if (
                        assignmentResult.isFailure
                    ) {
                        add(
                            "배정",
                        )
                    }
                }
                    .takeIf {
                        it.isNotEmpty()
                    }
                    ?.joinToString(
                        separator =
                            "·",

                        postfix =
                            " 정보를 일부 불러오지 못했습니다.",
                    )

            _uiState.update {
                it.copy(
                    patient =
                        patient,

                    survey =
                        surveyResult
                            .getOrNull(),

                    assignments =
                        assignments,

                    currentAssignment =
                        currentAssignment,

                    careStatus =
                        careStatus,

                    isLoading =
                        false,

                    hasLoaded =
                        true,

                    warningMessage =
                        warning,

                    errorMessage =
                        null,
                )
            }
        }
    }

    fun openSurvey() {
        _uiState.update {
            it.copy(
                isSurveyDialogOpen =
                    true,
            )
        }
    }

    fun closeSurvey() {
        _uiState.update {
            it.copy(
                isSurveyDialogOpen =
                    false,
            )
        }
    }

    class Factory(
        private val patientId:
            String,

        private val patientRepository:
            GuardianPatientRepository,

        private val surveyRepository:
            GuardianSurveyRepository,

        private val caregiverRepository:
            GuardianCaregiverRepository,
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
                modelClass
                    .isAssignableFrom(
                        GuardianPatientDetailViewModel::
                            class.java,
                    )
            ) {
                return GuardianPatientDetailViewModel(
                    patientId =
                        patientId,

                    patientRepository =
                        patientRepository,

                    surveyRepository =
                        surveyRepository,

                    caregiverRepository =
                        caregiverRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}