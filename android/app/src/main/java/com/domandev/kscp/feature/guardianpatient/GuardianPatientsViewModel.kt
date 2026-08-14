package com.domandev.kscp.feature.guardianpatient

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientCreateInput
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.GuardianPatientUpdateInput
import com.domandev.kscp.data.repository.GuardianPatientRegistrationDraftInput
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Locale
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException


class GuardianPatientsViewModel(
    private val patientRepository:
        GuardianPatientRepository,

    private val surveyRepository:
        GuardianSurveyRepository,

    private val caregiverRepository:
        GuardianCaregiverRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            GuardianPatientsUiState(),
        )

    val uiState:
        StateFlow<GuardianPatientsUiState> =
        _uiState.asStateFlow()

    init {
        loadPatients()
    }

    fun loadPatients() {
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

                    assignmentWarningMessage =
                        null,
                )
            }

            try {
                /*
                * 환자 목록은 이 화면의 필수 데이터다.
                * 환자 조회가 실패하면 화면 전체 오류로 처리한다.
                */
                val patients =
                    patientRepository
                        .getPatients()

                /*
                * 배정 정보는 부가 데이터다.
                * 실패하더라도 환자 목록 자체는 계속 보여준다.
                *
                * 최신 Web 환자 관리도 동일하게
                * 환자 조회 성공 + 배정 조회 실패를 허용한다.
                */
                val assignmentsResult =
                    runCatching {
                        caregiverRepository
                            .getMyAssignments()
                    }

                _uiState.update {
                    it.copy(
                        patients =
                            patients,

                        assignments =
                            assignmentsResult
                                .getOrDefault(
                                    emptyList(),
                                ),

                        assignmentWarningMessage =
                            if (
                                assignmentsResult
                                    .isFailure
                            ) {
                                "간병인 배정 정보를 불러오지 못했습니다. 환자 목록은 정상적으로 표시합니다."
                            } else {
                                null
                            },

                        isLoading =
                            false,

                        hasLoaded =
                            true,

                        errorMessage =
                            null,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading =
                            false,

                        hasLoaded =
                            true,

                        errorMessage =
                            exception
                                .toLoadMessage(),
                    )
                }
            }
        }
    }

    fun openSurvey(
        patient: GuardianPatient,
    ) {
        _uiState.update {
            it.copy(
                selectedPatient = null,
                surveyTarget = patient,
            )
        }
    }

    fun closeSurvey() {
        _uiState.update {
            it.copy(
                surveyTarget = null,
            )
        }
    }

    fun openPatientDetail(
        patientId: String,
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
                    selectedPatient = null,
                    isDetailLoading = true,
                    detailErrorMessage = null,
                )
            }

            try {
                val patient =
                    patientRepository
                        .getPatient(
                            patientId,
                        )

                _uiState.update {
                    it.copy(
                        selectedPatient =
                            patient,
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
                        detailErrorMessage =
                            exception
                                .toDetailMessage(),
                    )
                }
            }
        }
    }

    fun closePatientDetail() {
        _uiState.update {
            it.copy(
                selectedPatient = null,
                detailErrorMessage = null,
            )
        }
    }

    fun clearDetailError() {
        _uiState.update {
            it.copy(
                detailErrorMessage = null,
            )
        }
    }

    fun openCreateDialog() {
        if (
            _uiState.value
                .isDraftLoading ||
            _uiState.value
                .isCreating
        ) {
            return
        }

        _uiState.update {
            it.copy(
                isCreateDialogOpen =
                    true,

                createForm =
                    GuardianPatientRegistrationFormState(),

                registrationStep =
                    0,

                registrationErrors =
                    emptyList(),

                createErrorMessage =
                    null,

                draftStatusMessage =
                    null,

                hasRegistrationDraft =
                    false,

                draftUpdatedAt =
                    null,

                successMessage =
                    null,

                isDraftLoading =
                    true,
            )
        }

        viewModelScope.launch {
            try {
                val draft =
                    patientRepository
                        .getRegistrationDraft()

                if (
                    draft ==
                    null
                ) {
                    _uiState.update {
                        it.copy(
                            isDraftLoading =
                                false,
                        )
                    }

                    return@launch
                }

                _uiState.update {
                    it.copy(
                        createForm =
                            draft
                                .formData
                                .toRegistrationFormState(),

                        registrationStep =
                            draft
                                .currentStep
                                .coerceIn(
                                    0,
                                    guardianPatientRegistrationSteps
                                        .lastIndex,
                                ),

                        registrationErrors =
                            emptyList(),

                        isDraftLoading =
                            false,

                        hasRegistrationDraft =
                            true,

                        draftUpdatedAt =
                            draft.updatedAt,

                        draftStatusMessage =
                            "임시 저장된 환자 등록 내용을 불러왔습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isDraftLoading =
                            false,

                        createErrorMessage =
                            exception
                                .toDraftLoadMessage(),
                    )
                }
            }
        }
    }

    fun closeCreateDialog() {
        if (
            _uiState.value
                .isCreating ||
            _uiState.value
                .isDraftLoading ||
            _uiState.value
                .isDraftSaving ||
            _uiState.value
                .isDraftDeleting
        ) {
            return
        }

        _uiState.update {
            it.copy(
                isCreateDialogOpen =
                    false,

                createForm =
                    GuardianPatientRegistrationFormState(),

                registrationStep =
                    0,

                registrationErrors =
                    emptyList(),

                createErrorMessage =
                    null,

                draftStatusMessage =
                    null,
            )
        }
    }

    fun updateCreateForm(
        transform:
            (
                GuardianPatientRegistrationFormState,
            ) -> GuardianPatientRegistrationFormState,
    ) {
        if (
            _uiState.value
                .isCreating
        ) {
            return
        }

        _uiState.update {
            it.copy(
                createForm =
                    transform(
                        it.createForm,
                    ),

                registrationErrors =
                    emptyList(),

                createErrorMessage =
                    null,
            )
        }
    }

    fun previousRegistrationStep() {
        val state =
            _uiState.value

        if (
            state.registrationStep <=
            0 ||
            state.isCreating ||
            state.isDraftLoading ||
            state.isDraftSaving
        ) {
            return
        }

        _uiState.update {
            it.copy(
                registrationStep =
                    (
                        it.registrationStep -
                            1
                    )
                        .coerceAtLeast(
                            0,
                        ),

                registrationErrors =
                    emptyList(),

                createErrorMessage =
                    null,
            )
        }
    }

    fun nextRegistrationStep() {
        val state =
            _uiState.value

        if (
            state.isCreating ||
            state.isDraftLoading ||
            state.isDraftSaving ||
            state.isDraftDeleting
        ) {
            return
        }

        val step =
            guardianPatientRegistrationSteps[
                state.registrationStep
                    .coerceIn(
                        0,
                        guardianPatientRegistrationSteps
                            .lastIndex,
                    )
            ]

        val errors =
            state.createForm
                .validateRegistrationStep(
                    step,
                )

        if (
            errors.isNotEmpty()
        ) {
            _uiState.update {
                it.copy(
                    registrationErrors =
                        errors,

                    createErrorMessage =
                        null,
                )
            }

            return
        }

        if (
            state.registrationStep <
            guardianPatientRegistrationSteps
                .lastIndex
        ) {
            _uiState.update {
                it.copy(
                    registrationStep =
                        it.registrationStep +
                            1,

                    registrationErrors =
                        emptyList(),

                    createErrorMessage =
                        null,
                )
            }

            return
        }

        createPatientWithSurvey()
    }

    fun saveRegistrationDraft() {
        val state =
            _uiState.value

        if (
            state.isCreating ||
            state.isDraftSaving ||
            state.isDraftDeleting
        ) {
            return
        }

        val form =
            state.createForm

        if (
            !form.hasAnyRegistrationInput()
        ) {
            _uiState.update {
                it.copy(
                    createErrorMessage =
                        "임시 저장할 내용을 먼저 입력해 주세요.",
                )
            }

            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isDraftSaving =
                        true,

                    createErrorMessage =
                        null,

                    draftStatusMessage =
                        null,
                )
            }

            try {
                val draft =
                    patientRepository
                        .saveRegistrationDraft(
                            GuardianPatientRegistrationDraftInput(
                                formData =
                                    form.toRegistrationJson(),

                                currentStep =
                                    state.registrationStep,
                            ),
                        )

                _uiState.update {
                    it.copy(
                        isDraftSaving =
                            false,

                        hasRegistrationDraft =
                            true,

                        draftUpdatedAt =
                            draft.updatedAt,

                        draftStatusMessage =
                            "현재 단계까지의 환자 등록 내용을 임시 저장했습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isDraftSaving =
                            false,

                        createErrorMessage =
                            exception
                                .toDraftSaveMessage(),
                    )
                }
            }
        }
    }

    fun deleteRegistrationDraft() {
        val state =
            _uiState.value

        if (
            state.isCreating ||
            state.isDraftSaving ||
            state.isDraftDeleting
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isDraftDeleting =
                        true,

                    createErrorMessage =
                        null,

                    draftStatusMessage =
                        null,
                )
            }

            try {
                patientRepository
                    .deleteRegistrationDraft()

                _uiState.update {
                    it.copy(
                        isDraftDeleting =
                            false,

                        hasRegistrationDraft =
                            false,

                        draftUpdatedAt =
                            null,

                        createForm =
                            GuardianPatientRegistrationFormState(),

                        registrationStep =
                            0,

                        registrationErrors =
                            emptyList(),

                        draftStatusMessage =
                            "임시 저장 내용을 삭제했습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isDraftDeleting =
                            false,

                        createErrorMessage =
                            exception
                                .toDraftDeleteMessage(),
                    )
                }
            }
        }
    }

    private fun createPatientWithSurvey() {
        val state =
            _uiState.value

        if (
            state.isCreating
        ) {
            return
        }

        val form =
            state.createForm

        val firstInvalidStep =
            guardianPatientRegistrationSteps
                .indexOfFirst {
                    step ->

                    form
                        .validateRegistrationStep(
                            step,
                        )
                        .isNotEmpty()
                }

        if (
            firstInvalidStep >=
            0
        ) {
            val errors =
                form.validateRegistrationStep(
                    guardianPatientRegistrationSteps[
                        firstInvalidStep
                    ],
                )

            _uiState.update {
                it.copy(
                    registrationStep =
                        firstInvalidStep,

                    registrationErrors =
                        errors,

                    createErrorMessage =
                        "필수 입력값을 다시 확인해 주세요.",
                )
            }

            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isCreating =
                        true,

                    registrationErrors =
                        emptyList(),

                    createErrorMessage =
                        null,

                    successMessage =
                        null,
                )
            }

            var createdPatient:
                GuardianPatient? =
                null

            try {
                /*
                * 1. 환자 생성
                */
                createdPatient =
                    patientRepository
                        .createPatient(
                            form.toPatientCreateInput(),
                        )

                /*
                * 2. 현재 활성 설문 조회
                */
                val activeSurvey =
                    surveyRepository
                        .getActiveSurvey()

                /*
                * 3. 같은 등록 Form에서 만든 설문 답변 제출
                */
                surveyRepository
                    .submitSurvey(
                        surveyId =
                            activeSurvey.id,

                        patientId =
                            createdPatient.id,

                        answers =
                            form.toSurveyAnswers(),
                    )

                /*
                * 4. 등록 성공 후 임시저장 정리
                */
                val draftCleanupFailed =
                    try {
                        patientRepository
                            .deleteRegistrationDraft()

                        false
                    } catch (
                        _: Exception
                    ) {
                        true
                    }

                val refreshedPatients =
                    try {
                        patientRepository
                            .getPatients()
                    } catch (
                        _: Exception
                    ) {
                        listOf(
                            createdPatient,
                        ) +
                            _uiState
                                .value
                                .patients
                                .filterNot {
                                    it.id ==
                                        createdPatient.id
                                }
                    }

                _uiState.update {
                    it.copy(
                        patients =
                            refreshedPatients,

                        isCreating =
                            false,

                        isCreateDialogOpen =
                            false,

                        createForm =
                            GuardianPatientRegistrationFormState(),

                        registrationStep =
                            0,

                        registrationErrors =
                            emptyList(),

                        hasRegistrationDraft =
                            draftCleanupFailed,

                        draftUpdatedAt =
                            null,

                        draftStatusMessage =
                            null,

                        successMessage =
                            if (
                                draftCleanupFailed
                            ) {
                                "${createdPatient.name} 환자 등록과 설문 저장은 완료되었지만 임시 저장 데이터 정리에 실패했습니다."
                            } else {
                                "${createdPatient.name} 환자 등록과 설문 저장이 완료되었습니다."
                            },

                        hasLoaded =
                            true,
                    )
                }
            } catch (
                exception: Exception
            ) {
                /*
                * Web과 동일한 롤백 정책:
                * 환자 생성까지 성공했는데 설문 저장 단계에서 실패한 경우
                * 설문 없는 고아 환자가 남지 않도록 생성 환자를 삭제한다.
                */
                var rollbackFailed =
                    false

                createdPatient
                    ?.let {
                        patient ->

                        try {
                            patientRepository
                                .deletePatient(
                                    patientId =
                                        patient.id,
                                )
                        } catch (
                            _: Exception
                        ) {
                            rollbackFailed =
                                true
                        }
                    }

                _uiState.update {
                    it.copy(
                        isCreating =
                            false,

                        createErrorMessage =
                            exception
                                .toRegistrationSubmitMessage(
                                    rollbackFailed =
                                        rollbackFailed,
                                ),
                    )
                }
            }
        }
    }

    fun openEditDialog(
        patient: GuardianPatient,
    ) {
        _uiState.update {
            it.copy(
                selectedPatient = null,
                isEditDialogOpen = true,
                editingPatientId =
                    patient.id,
                editForm =
                    patient.toFormState(),
                editErrorMessage = null,
                successMessage = null,
            )
        }
    }

    fun closeEditDialog() {
        if (_uiState.value.isUpdating) {
            return
        }

        _uiState.update {
            it.copy(
                isEditDialogOpen = false,
                editingPatientId = null,
                editForm =
                    GuardianPatientCreateFormState(),
                editErrorMessage = null,
            )
        }
    }

    fun updateEditForm(
        transform:
            (
                GuardianPatientCreateFormState,
            ) -> GuardianPatientCreateFormState,
    ) {
        if (_uiState.value.isUpdating) {
            return
        }

        _uiState.update {
            it.copy(
                editForm =
                    transform(
                        it.editForm,
                    ),
                editErrorMessage = null,
            )
        }
    }

    fun updatePatient() {
        if (_uiState.value.isUpdating) {
            return
        }

        val patientId =
            _uiState.value
                .editingPatientId
                ?: return

        val form =
            _uiState.value.editForm

        val currentPatient =
            _uiState.value
                .patients
                .firstOrNull {
                    patient ->

                    patient.id ==
                        patientId
                }
                ?: return

        val validationMessage =
            form.validate()

        if (validationMessage != null) {
            _uiState.update {
                it.copy(
                    editErrorMessage =
                        validationMessage,
                )
            }
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isUpdating = true,
                    editErrorMessage = null,
                    successMessage = null,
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

                                    address =
                                        form.address,

                                    memo =
                                        form.memo,

                                    currentProfile =
                                        currentPatient.profile,
                                ),
                        )

                _uiState.update {
                    it.copy(
                        patients =
                            it.patients.map {
                                patient ->

                                if (
                                    patient.id ==
                                    updatedPatient.id
                                ) {
                                    updatedPatient
                                } else {
                                    patient
                                }
                            },
                        isUpdating = false,
                        isEditDialogOpen =
                            false,
                        editingPatientId =
                            null,
                        editForm =
                            GuardianPatientCreateFormState(),
                        successMessage =
                            "${updatedPatient.name} 환자 정보를 수정했습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isUpdating = false,
                        editErrorMessage =
                            exception
                                .toUpdateMessage(),
                    )
                }
            }
        }
    }

    fun requestDeletePatient(
        patient: GuardianPatient,
    ) {
        _uiState.update {
            it.copy(
                selectedPatient = null,
                deleteTarget =
                    patient,
                deleteErrorMessage = null,
                successMessage = null,
            )
        }
    }

    fun cancelDeletePatient() {
        if (_uiState.value.isDeleting) {
            return
        }

        _uiState.update {
            it.copy(
                deleteTarget = null,
                deleteErrorMessage = null,
            )
        }
    }

    fun confirmDeletePatient() {
        if (_uiState.value.isDeleting) {
            return
        }

        val patient =
            _uiState.value
                .deleteTarget
                ?: return

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isDeleting = true,
                    deleteErrorMessage = null,
                    successMessage = null,
                )
            }

            try {
                patientRepository
                    .deletePatient(
                        patientId =
                            patient.id,
                    )

                _uiState.update {
                    it.copy(
                        patients =
                            it.patients
                                .filterNot {
                                    item ->
                                    item.id ==
                                        patient.id
                                },
                        deleteTarget = null,
                        isDeleting = false,
                        deleteErrorMessage =
                            null,
                        successMessage =
                            "${patient.name} 환자를 삭제했습니다.",
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isDeleting = false,
                        deleteErrorMessage =
                            exception
                                .toDeleteMessage(),
                    )
                }
            }
        }
    }

    fun clearSuccessMessage() {
        _uiState.update {
            it.copy(
                successMessage = null,
            )
        }
    }

    private fun Exception
        .toLoadMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
                    401, 403 ->
                        "로그인 정보가 만료되었거나 환자 정보를 조회할 권한이 없습니다."

                    else ->
                        "환자 목록을 불러오지 못했습니다."
                }

            else ->
                "환자 목록을 불러오는 중 오류가 발생했습니다."
        }
    }

    private fun Exception
        .toDetailMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
                    401, 403 ->
                        "해당 환자 정보를 조회할 권한이 없습니다."

                    404 ->
                        "환자 정보를 찾을 수 없습니다."

                    else ->
                        "환자 상세 정보를 불러오지 못했습니다."
                }

            else ->
                "환자 상세 정보를 불러오는 중 오류가 발생했습니다."
        }
    }

    private fun Exception
        .toCreateMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
                    401, 403 ->
                        "환자를 등록할 권한이 없거나 로그인 정보가 만료되었습니다."

                    422 ->
                        "입력한 환자 정보의 형식을 확인해 주세요."

                    else ->
                        "환자 등록에 실패했습니다."
                }

            else ->
                "환자를 등록하는 중 오류가 발생했습니다."
        }
    }

    private fun Exception
        .toUpdateMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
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
        .toDeleteMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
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

    class Factory(
        private val patientRepository:
            GuardianPatientRepository,

        private val surveyRepository:
            GuardianSurveyRepository,

        private val caregiverRepository:
            GuardianCaregiverRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel>
            create(
                modelClass: Class<T>,
            ): T {
            if (
                modelClass
                    .isAssignableFrom(
                        GuardianPatientsViewModel::
                            class.java,
                    )
            ) {
                return GuardianPatientsViewModel(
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

internal fun GuardianPatient.toFormState():
    GuardianPatientCreateFormState {

    return GuardianPatientCreateFormState(
        name =
            name,

        birthDate =
            birthDate.orEmpty(),

        gender =
            gender.orEmpty(),

        relation =
            relation.orEmpty(),

        phone =
            phone.orEmpty(),

        diagnosis =
            diagnosis.orEmpty(),

        address =
            address.orEmpty(),

        memo =
            memo.orEmpty(),
    )
}

internal fun GuardianPatientCreateFormState
    .validate():
    String? {
    val trimmedName =
        name.trim()

    if (trimmedName.isBlank()) {
        return "환자 이름을 입력해 주세요."
    }

    if (trimmedName.length > 50) {
        return "환자 이름은 50자 이내로 입력해 주세요."
    }

    val trimmedBirthDate =
        birthDate.trim()

    if (
        trimmedBirthDate.isNotBlank() &&
        !trimmedBirthDate.isValidDate()
    ) {
        return "생년월일은 YYYY-MM-DD 형식으로 입력해 주세요."
    }

    if (gender.trim().length > 20) {
        return "성별 정보가 너무 깁니다."
    }

    if (relation.trim().length > 50) {
        return "보호자와의 관계는 50자 이내로 입력해 주세요."
    }

    if (phone.trim().length > 30) {
        return "연락처는 30자 이내로 입력해 주세요."
    }

    if (diagnosis.trim().length > 255) {
        return "진단 정보는 255자 이내로 입력해 주세요."
    }

    if (address.trim().length > 255) {
        return "주소는 255자 이내로 입력해 주세요."
    }

    return null
}

private fun String.isValidDate():
    Boolean {
    if (
        !matches(
            Regex(
                """^\d{4}-\d{2}-\d{2}$""",
            ),
        )
    ) {
        return false
    }

    return try {
        val formatter =
            SimpleDateFormat(
                "yyyy-MM-dd",
                Locale.US,
            ).apply {
                isLenient = false
            }

        formatter.parse(this) != null
    } catch (
        _: Exception
    ) {
        false
    }
}

private fun GuardianPatientCreateFormState
    .hasAnyInput():
    Boolean {
    return listOf(
        name,
        birthDate,
        gender,
        relation,
        phone,
        diagnosis,
        address,
        memo,
    ).any {
        it.isNotBlank()
    }
}

private fun Exception.toDraftLoadMessage():
    String {
    return when (this) {
        is IOException ->
            "임시 저장 정보를 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (code()) {
                401, 403 ->
                    "로그인 정보가 만료되었거나 임시 저장 정보를 조회할 권한이 없습니다."

                else ->
                    "임시 저장 정보를 불러오지 못했습니다."
            }

        else ->
            "임시 저장 정보를 불러오는 중 오류가 발생했습니다."
    }
}

private fun Exception.toDraftSaveMessage():
    String {
    return when (this) {
        is IOException ->
            "임시 저장에 실패했습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (code()) {
                401, 403 ->
                    "로그인 정보가 만료되었거나 임시 저장 권한이 없습니다."

                422 ->
                    "임시 저장할 데이터 형식을 확인해 주세요."

                else ->
                    "환자 정보를 임시 저장하지 못했습니다."
            }

        else ->
            "환자 정보를 임시 저장하는 중 오류가 발생했습니다."
    }
}

private fun Exception.toDraftDeleteMessage():
    String {
    return when (this) {
        is IOException ->
            "임시 저장 내용을 삭제할 수 없습니다. 인터넷 연결을 확인해 주세요."

        is HttpException ->
            when (code()) {
                401, 403 ->
                    "임시 저장 내용을 삭제할 권한이 없습니다."

                else ->
                    "임시 저장 내용을 삭제하지 못했습니다."
            }

        else ->
            "임시 저장 내용을 삭제하는 중 오류가 발생했습니다."
    }
}

private fun Exception
    .toRegistrationSubmitMessage(
        rollbackFailed:
            Boolean,
    ): String {

    val baseMessage =
        when (
            this
        ) {
            is IOException ->
                "환자 등록 또는 설문 저장 중 서버에 연결할 수 없습니다."

            is HttpException ->
                when (
                    code()
                ) {
                    401, 403 ->
                        "환자를 등록할 권한이 없거나 로그인 정보가 만료되었습니다."

                    404 ->
                        "현재 활성화된 환자 설문을 찾을 수 없습니다."

                    409 ->
                        "현재 상태에서는 환자 설문을 저장할 수 없습니다."

                    422 ->
                        "입력한 환자 또는 설문 정보의 형식을 확인해 주세요."

                    else ->
                        "환자 등록 또는 설문 저장에 실패했습니다."
                }

            else ->
                "환자 등록 또는 설문 저장 중 오류가 발생했습니다."
        }

    return if (
        rollbackFailed
    ) {
        "$baseMessage 생성된 환자의 자동 정리에도 실패했으므로 환자 목록을 확인해 주세요."
    } else {
        "$baseMessage 입력 내용을 확인한 뒤 다시 시도해 주세요."
    }
}