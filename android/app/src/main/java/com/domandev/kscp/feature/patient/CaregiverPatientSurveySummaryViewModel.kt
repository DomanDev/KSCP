package com.domandev.kscp.feature.patient

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.data.repository.CaregiverSurveySummary
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

data class CaregiverPatientSurveySummaryUiState(
    val surveySummary:
        CaregiverSurveySummary? = null,
    val expandedSectionTitles:
        Set<String> = emptySet(),
    val isLoading:
        Boolean = false,
    val hasLoaded:
        Boolean = false,
    val errorMessage:
        String? = null,
)

class CaregiverPatientSurveySummaryViewModel(
    private val patientId:
        String,
    private val patientRepository:
        CaregiverPatientRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverPatientSurveySummaryUiState(),
        )

    val uiState:
        StateFlow<
            CaregiverPatientSurveySummaryUiState
        > =
        _uiState.asStateFlow()

    init {
        load()
    }

    fun load() {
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
                val summary =
                    patientRepository
                        .getSurveySummary(
                            patientId,
                        )

                _uiState.update {
                    it.copy(
                        surveySummary =
                            summary,
                        expandedSectionTitles =
                            summary.sections
                                .firstOrNull()
                                ?.title
                                ?.let { setOf(it) }
                                ?: emptySet(),
                        isLoading = false,
                        hasLoaded = true,
                        errorMessage = null,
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
                            exception.toUserMessage(),
                    )
                }
            }
        }
    }

    fun toggleSection(
        title: String,
    ) {
        _uiState.update {
            val next =
                it.expandedSectionTitles
                    .toMutableSet()

            if (next.contains(title)) {
                next.remove(title)
            } else {
                next.add(title)
            }

            it.copy(
                expandedSectionTitles =
                    next,
            )
        }
    }

    private fun Exception.toUserMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
                    401, 403 ->
                        "설문 정보를 조회할 권한이 없습니다."

                    404 ->
                        "저장된 설문 정보가 없습니다."

                    else ->
                        "설문 정보를 불러오지 못했습니다."
                }

            else ->
                "설문 정보를 처리하는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val patientId:
            String,
        private val patientRepository:
            CaregiverPatientRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    CaregiverPatientSurveySummaryViewModel::
                        class.java,
                )
            ) {
                return CaregiverPatientSurveySummaryViewModel(
                    patientId =
                        patientId,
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