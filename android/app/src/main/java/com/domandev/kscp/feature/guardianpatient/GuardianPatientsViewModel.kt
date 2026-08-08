package com.domandev.kscp.feature.guardianpatient

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianPatientRepository
import java.io.IOException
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
                    detailErrorMessage =
                        null,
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