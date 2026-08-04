package com.domandev.kscp.feature.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverProfile
import com.domandev.kscp.data.repository.CaregiverRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverAvailabilityViewModel(
    private val caregiverRepository:
        CaregiverRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverAvailabilityUiState(),
        )

    val uiState:
        StateFlow<CaregiverAvailabilityUiState> =
        _uiState.asStateFlow()

    init {
        loadAvailability()
    }

    fun loadAvailability() {
        if (_uiState.value.isLoading) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading = true,
                    errorMessage = null,
                    successMessage = null,
                )
            }

            try {
                val profile =
                    caregiverRepository
                        .getMyProfile()

                _uiState.value =
                    profile
                        .toAvailabilityUiState()

            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading = false,
                        errorMessage =
                            exception
                                .toUserMessage(),
                    )
                }
            }
        }
    }

    fun toggleHour(
        day: String,
        hour: Int,
    ) {
        if (
            day !in weekDays ||
            hour !in 0..23
        ) {
            return
        }

        _uiState.update { state ->
            val updatedAvailability =
                state.availability
                    .toMutableMap()

            val selectedHours =
                updatedAvailability[day]
                    .orEmpty()
                    .toMutableSet()

            if (hour in selectedHours) {
                selectedHours.remove(hour)
            } else {
                selectedHours.add(hour)
            }

            if (selectedHours.isEmpty()) {
                updatedAvailability
                    .remove(day)
            } else {
                updatedAvailability[day] =
                    selectedHours.toSortedSet()
            }

            state.copy(
                availability =
                    updatedAvailability,
                errorMessage = null,
                successMessage = null,
            )
        }
    }

    fun selectStandardHours(
        day: String,
    ) {
        if (day !in weekDays) {
            return
        }

        _uiState.update { state ->
            state.copy(
                availability =
                    state.availability +
                        (
                            day to
                                (9..17)
                                    .toSet()
                        ),
                errorMessage = null,
                successMessage = null,
            )
        }
    }

    fun clearDay(
        day: String,
    ) {
        _uiState.update { state ->
            state.copy(
                availability =
                    state.availability -
                        day,
                errorMessage = null,
                successMessage = null,
            )
        }
    }

    fun selectWeekdaysStandard() {
        _uiState.update { state ->
            val updatedAvailability =
                state.availability
                    .toMutableMap()

            weekDays
                .take(5)
                .forEach { day ->
                    updatedAvailability[day] =
                        (9..17).toSet()
                }

            state.copy(
                availability =
                    updatedAvailability,
                errorMessage = null,
                successMessage = null,
            )
        }
    }

    fun clearAll() {
        _uiState.update {
            it.copy(
                availability =
                    emptyMap(),
                errorMessage = null,
                successMessage = null,
            )
        }
    }

    fun saveAvailability() {
        val currentState =
            _uiState.value

        if (currentState.isSaving) {
            return
        }

        val requestAvailability =
            weekDays
                .mapNotNull { day ->
                    val hours =
                        currentState
                            .availability[day]
                            .orEmpty()
                            .filter {
                                it in 0..23
                            }
                            .distinct()
                            .sorted()

                    if (hours.isEmpty()) {
                        null
                    } else {
                        day to hours
                    }
                }
                .toMap()

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isSaving = true,
                    errorMessage = null,
                    successMessage = null,
                )
            }

            try {
                val updatedProfile =
                    caregiverRepository
                        .updateAvailability(
                            requestAvailability,
                        )

                _uiState.value =
                    updatedProfile
                        .toAvailabilityUiState()
                        .copy(
                            successMessage =
                                "근무 가능시간이 저장되었습니다.",
                        )

            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isSaving = false,
                        errorMessage =
                            exception
                                .toUserMessage(),
                    )
                }
            }
        }
    }

    private fun Exception.toUserMessage():
        String {
        return when (this) {
            is HttpException -> {
                when (code()) {
                    400, 422 ->
                        "선택한 근무 가능시간을 다시 확인해 주세요."

                    401, 403 ->
                        "로그인 정보가 만료되었습니다."

                    404 ->
                        "간병인 프로필을 찾을 수 없습니다."

                    else ->
                        "근무 가능시간 요청에 실패했습니다."
                }
            }

            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            else ->
                "근무 가능시간을 처리하는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val caregiverRepository:
            CaregiverRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    CaregiverAvailabilityViewModel::
                        class.java,
                )
            ) {
                return CaregiverAvailabilityViewModel(
                    caregiverRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }

    companion object {
        val weekDays =
            listOf(
                "월",
                "화",
                "수",
                "목",
                "금",
                "토",
                "일",
            )
    }
}

private fun CaregiverProfile
    .toAvailabilityUiState():
    CaregiverAvailabilityUiState {
    return CaregiverAvailabilityUiState(
        availability =
            availability
                .mapValues { (_, hours) ->
                    hours
                        .filter {
                            it in 0..23
                        }
                        .toSet()
                },
        isLoading = false,
        isSaving = false,
        hasLoaded = true,
    )
}