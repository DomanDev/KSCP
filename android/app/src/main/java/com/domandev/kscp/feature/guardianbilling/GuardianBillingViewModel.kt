package com.domandev.kscp.feature.guardianbilling

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class GuardianBillingViewModel(
    private val repository:
        GuardianCaregiverRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            GuardianBillingUiState(),
        )

    val uiState:
        StateFlow<GuardianBillingUiState> =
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
                )
            }

            try {
                val overview =
                    repository
                        .getBillingOverview()

                _uiState.update {
                    it.copy(
                        rows =
                            overview.rows,

                        summary =
                            overview.summary,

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
                                .toBillingMessage(),
                    )
                }
            }
        }
    }

    fun selectFilter(
        filter:
            GuardianBillingFilter,
    ) {
        _uiState.update {
            it.copy(
                selectedFilter =
                    filter,
            )
        }
    }

    fun openDetail(
        id:
            String,
    ) {
        _uiState.update {
            it.copy(
                selectedDetailId =
                    id,
            )
        }
    }

    fun closeDetail() {
        _uiState.update {
            it.copy(
                selectedDetailId =
                    null,
            )
        }
    }

    fun openCalculation(
        id:
            String,
    ) {
        val row =
            _uiState.value.rows
                .firstOrNull {
                    it.id ==
                        id
                }
                ?: return

        val defaultCareDays =
            if (
                row.scheduledMinutes ==
                    null &&
                row.careRecordCount >
                    0
            ) {
                row.careRecordCount
            } else {
                0
            }

        _uiState.update {
            it.copy(
                selectedCalculationId =
                    id,

                dailyHours =
                    "4",

                careDays =
                    defaultCareDays
                        .toString(),

                nightHours =
                    "0",

                holidayHours =
                    "0",

                platformFeeRate =
                    "0",
            )
        }
    }

    fun closeCalculation() {
        _uiState.update {
            it.copy(
                selectedCalculationId =
                    null,
            )
        }
    }

    fun openPayment(
        id:
            String,
    ) {
        _uiState.update {
            it.copy(
                selectedPaymentId =
                    id,
            )
        }
    }

    fun closePayment() {
        _uiState.update {
            it.copy(
                selectedPaymentId =
                    null,
            )
        }
    }

    fun updateDailyHours(
        value:
            String,
    ) {
        _uiState.update {
            it.copy(
                dailyHours =
                    value,
            )
        }
    }

    fun updateCareDays(
        value:
            String,
    ) {
        _uiState.update {
            it.copy(
                careDays =
                    value,
            )
        }
    }

    fun updateNightHours(
        value:
            String,
    ) {
        _uiState.update {
            it.copy(
                nightHours =
                    value,
            )
        }
    }

    fun updateHolidayHours(
        value:
            String,
    ) {
        _uiState.update {
            it.copy(
                holidayHours =
                    value,
            )
        }
    }

    fun updatePlatformFeeRate(
        value:
            String,
    ) {
        _uiState.update {
            it.copy(
                platformFeeRate =
                    value,
            )
        }
    }

    private fun Exception.toBillingMessage():
        String {

        return when (
            this
        ) {
            is IOException ->
                "청구 정보를 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (
                    code()
                ) {
                    401, 403 ->
                        "청구 정보를 조회할 권한이 없거나 로그인 정보가 만료되었습니다."

                    else ->
                        "청구 정보를 불러오지 못했습니다."
                }

            else ->
                "청구 정보를 불러오는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val repository:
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
                        GuardianBillingViewModel::
                            class.java,
                    )
            ) {
                return GuardianBillingViewModel(
                    repository =
                        repository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}