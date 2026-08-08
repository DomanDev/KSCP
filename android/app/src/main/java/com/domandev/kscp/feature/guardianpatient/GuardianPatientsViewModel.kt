package com.domandev.kscp.feature.guardianpatient

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientCreateInput
import com.domandev.kscp.data.repository.GuardianPatientRepository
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
        if (_uiState.value.isLoading) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                )
            }

            try {
                val patients =
                    patientRepository
                        .getPatients()

                _uiState.update {
                    it.copy(
                        patients = patients,
                        isLoading = false,
                        hasLoaded = true,
                    )
                }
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
        _uiState.update {
            it.copy(
                isCreateDialogOpen = true,
                createForm =
                    GuardianPatientCreateFormState(),
                createErrorMessage = null,
                successMessage = null,
            )
        }
    }

    fun closeCreateDialog() {
        if (_uiState.value.isCreating) {
            return
        }

        _uiState.update {
            it.copy(
                isCreateDialogOpen = false,
                createForm =
                    GuardianPatientCreateFormState(),
                createErrorMessage = null,
            )
        }
    }

    fun updateCreateForm(
        transform:
            (
                GuardianPatientCreateFormState,
            ) -> GuardianPatientCreateFormState,
    ) {
        if (_uiState.value.isCreating) {
            return
        }

        _uiState.update {
            it.copy(
                createForm =
                    transform(
                        it.createForm,
                    ),
                createErrorMessage = null,
            )
        }
    }

    fun createPatient() {
        if (_uiState.value.isCreating) {
            return
        }

        val form =
            _uiState.value.createForm

        val validationMessage =
            form.validate()

        if (validationMessage != null) {
            _uiState.update {
                it.copy(
                    createErrorMessage =
                        validationMessage,
                )
            }
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isCreating = true,
                    createErrorMessage = null,
                    successMessage = null,
                )
            }

            try {
                val createdPatient =
                    patientRepository
                        .createPatient(
                            GuardianPatientCreateInput(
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

                val refreshedPatients =
                    try {
                        patientRepository
                            .getPatients()
                    } catch (
                        _: Exception
                    ) {
                        insertCreatedPatient(
                            current =
                                _uiState
                                    .value
                                    .patients,
                            created =
                                createdPatient,
                        )
                    }

                _uiState.update {
                    it.copy(
                        patients =
                            refreshedPatients,
                        isCreating = false,
                        isCreateDialogOpen =
                            false,
                        createForm =
                            GuardianPatientCreateFormState(),
                        createErrorMessage =
                            null,
                        successMessage =
                            "${createdPatient.name} 환자를 등록했습니다.",
                        hasLoaded = true,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isCreating = false,
                        createErrorMessage =
                            exception
                                .toCreateMessage(),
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

    private fun insertCreatedPatient(
        current:
            List<GuardianPatient>,
        created:
            GuardianPatient,
    ): List<GuardianPatient> {
        return listOf(created) +
            current.filterNot {
                it.id == created.id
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

    class Factory(
        private val patientRepository:
            GuardianPatientRepository,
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
                    patientRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}

private fun GuardianPatientCreateFormState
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

    if (
        cognitiveStatus
            .trim()
            .length > 50
    ) {
        return "인지 상태는 50자 이내로 입력해 주세요."
    }

    if (
        mobilityStatus
            .trim()
            .length > 50
    ) {
        return "거동 상태는 50자 이내로 입력해 주세요."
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