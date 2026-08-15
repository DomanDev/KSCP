package com.domandev.kscp.feature.patient

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverPatientDetailViewModel(
    private val patientId:
        String,

    private val showSurveySummary:
        Boolean,

    private val patientRepository:
        CaregiverPatientRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverPatientDetailUiState(),
        )

    val uiState:
        StateFlow<
            CaregiverPatientDetailUiState
        > =
        _uiState.asStateFlow()

    init {
        load()
    }

    fun load() {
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

                    surveyMessage =
                        null,
                )
            }

            try {
                val patient =
                    patientRepository
                        .getAssignedPatient(
                            patientId,
                        )

                val surveySummary =
                    if (
                        showSurveySummary
                    ) {
                        try {
                            patientRepository
                                .getSurveySummary(
                                    patientId,
                                )
                        } catch (
                            exception:
                                HttpException
                        ) {
                            if (
                                exception.code() ==
                                404
                            ) {
                                null
                            } else {
                                throw exception
                            }
                        } catch (
                            _: Exception
                        ) {
                            null
                        }
                    } else {
                        null
                    }

                _uiState.update {
                    it.copy(
                        patient =
                            patient,

                        surveySummary =
                            surveySummary,

                        isLoading =
                            false,

                        hasLoaded =
                            true,

                        surveyMessage =
                            if (
                                showSurveySummary &&
                                surveySummary ==
                                null
                            ) {
                                "저장된 설문 요약이 없거나 불러오지 못했습니다."
                            } else {
                                null
                            },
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

    private fun Exception
        .toUserMessage():
        String {

        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (
                    code()
                ) {
                    401,
                    403,
                    ->
                        "로그인 정보가 만료되었거나 환자 조회 권한이 없습니다."

                    404 ->
                        "현재 담당 중인 환자 정보를 찾을 수 없습니다."

                    else ->
                        "환자 정보를 불러오지 못했습니다."
                }

            else ->
                "환자 정보를 처리하는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val patientId:
            String,

        private val showSurveySummary:
            Boolean,

        private val patientRepository:
            CaregiverPatientRepository,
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
                        CaregiverPatientDetailViewModel::
                            class.java,
                    )
            ) {
                return CaregiverPatientDetailViewModel(
                    patientId =
                        patientId,

                    showSurveySummary =
                        showSurveySummary,

                    patientRepository =
                        patientRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}