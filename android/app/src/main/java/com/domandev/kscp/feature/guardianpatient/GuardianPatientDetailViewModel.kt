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
import com.domandev.kscp.data.repository.GuardianPatientUpdateInput
import java.io.IOException
import retrofit2.HttpException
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

    val isEditDialogOpen:
        Boolean = false,

    val editForm:
        GuardianPatientCreateFormState =
        GuardianPatientCreateFormState(),

    val isUpdating:
        Boolean = false,

    val editErrorMessage:
        String? = null,

    val isDeleteDialogOpen:
        Boolean = false,

    val isDeleting:
        Boolean = false,

    val deleteErrorMessage:
        String? = null,

    val deletedPatientId:
        String? = null,

    val successMessage:
        String? = null,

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

    fun openEditDialog() {
        val patient =
            _uiState.value
                .patient
                ?: return

        if (
            _uiState.value
                .isUpdating
        ) {
            return
        }

        _uiState.update {
            it.copy(
                isEditDialogOpen =
                    true,

                editForm =
                    patient
                        .toFormState(),

                editErrorMessage =
                    null,

                successMessage =
                    null,
            )
        }
    }

    fun closeEditDialog() {
        if (
            _uiState.value
                .isUpdating
        ) {
            return
        }

        _uiState.update {
            it.copy(
                isEditDialogOpen =
                    false,

                editForm =
                    GuardianPatientCreateFormState(),

                editErrorMessage =
                    null,
            )
        }
    }

    fun updateEditForm(
        transform:
            (
                GuardianPatientCreateFormState,
            ) -> GuardianPatientCreateFormState,
    ) {
        if (
            _uiState.value
                .isUpdating
        ) {
            return
        }

        _uiState.update {
            it.copy(
                editForm =
                    transform(
                        it.editForm,
                    ),

                editErrorMessage =
                    null,
            )
        }
    }

    fun updatePatient() {
        val state =
            _uiState.value

        if (
            state.isUpdating
        ) {
            return
        }

        val validationMessage =
            state.editForm
                .validate()

        if (
            validationMessage !=
            null
        ) {
            _uiState.update {
                it.copy(
                    editErrorMessage =
                        validationMessage,
                )
            }

            return
        }

        val form =
            state.editForm

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isUpdating =
                        true,

                    editErrorMessage =
                        null,

                    successMessage =
                        null,
                )
            }

            try {
                val updatedPatient =
                    patientRepository
                        .updatePatient(
                            patientId =
                                patientId,

                            input =
                                GuardianPatientUpdateInput(
                                    name =
                                        form.name,

                                    birthDate =
                                        form.birthDate,

                                    gender =
                                        form.gender,

                                    relation =
                                        form.relation,

                                    phone =
                                        form.phone,

                                    diagnosis =
                                        form.diagnosis,

                                    cognitiveStatus =
                                        form.cognitiveStatus,

                                    mobilityStatus =
                                        form.mobilityStatus,

                                    address =
                                        form.address,

                                    memo =
                                        form.memo,
                                ),
                        )

                _uiState.update {
                    it.copy(
                        patient =
                            updatedPatient,

                        isUpdating =
                            false,

                        isEditDialogOpen =
                            false,

                        editForm =
                            GuardianPatientCreateFormState(),

                        editErrorMessage =
                            null,

                        successMessage =
                            "${updatedPatient.name} 환자 정보를 수정했습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isUpdating =
                            false,

                        editErrorMessage =
                            exception
                                .toPatientUpdateMessage(),
                    )
                }
            }
        }
    }

    fun requestDeletePatient() {
        if (
            _uiState.value
                .isDeleting
        ) {
            return
        }

        _uiState.update {
            it.copy(
                isDeleteDialogOpen =
                    true,

                deleteErrorMessage =
                    null,

                successMessage =
                    null,
            )
        }
    }

    fun cancelDeletePatient() {
        if (
            _uiState.value
                .isDeleting
        ) {
            return
        }

        _uiState.update {
            it.copy(
                isDeleteDialogOpen =
                    false,

                deleteErrorMessage =
                    null,
            )
        }
    }

    fun confirmDeletePatient() {
        if (
            _uiState.value
                .isDeleting
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isDeleting =
                        true,

                    deleteErrorMessage =
                        null,

                    successMessage =
                        null,
                )
            }

            try {
                patientRepository
                    .deletePatient(
                        patientId =
                            patientId,
                    )

                _uiState.update {
                    it.copy(
                        isDeleting =
                            false,

                        isDeleteDialogOpen =
                            false,

                        deleteErrorMessage =
                            null,

                        deletedPatientId =
                            patientId,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isDeleting =
                            false,

                        deleteErrorMessage =
                            exception
                                .toPatientDeleteMessage(),
                    )
                }
            }
        }
    }

    fun consumeDeletedPatient() {
        _uiState.update {
            it.copy(
                deletedPatientId =
                    null,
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

private fun Exception
    .toPatientUpdateMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "환자 정보를 수정할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "환자 정보를 수정할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "수정할 환자를 찾을 수 없습니다."

                422 ->
                    "입력한 환자 정보의 형식을 확인해 주세요."

                else ->
                    "환자 정보 수정에 실패했습니다."
            }

        else ->
            "환자 정보를 수정하는 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toPatientDeleteMessage():
    String {

    return when (
        this
    ) {
        is IOException ->
            "환자를 삭제할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (
                code()
            ) {
                401, 403 ->
                    "환자를 삭제할 권한이 없거나 로그인 정보가 만료되었습니다."

                404 ->
                    "삭제할 환자를 찾을 수 없습니다."

                409 ->
                    "케어 기록 또는 간병인 매칭이 진행 중인 환자는 삭제할 수 없습니다."

                else ->
                    "환자 삭제에 실패했습니다."
            }

        else ->
            "환자를 삭제하는 중 오류가 발생했습니다."
    }
}