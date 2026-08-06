package com.domandev.kscp.feature.schedule

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverAssignedSchedule
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import java.io.IOException
import java.time.LocalDate
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverScheduleViewModel(
    private val assignmentRepository:
        CaregiverAssignmentRepository,
    private val todayProvider:
        () -> LocalDate = {
            LocalDate.now()
        },
) : ViewModel() {

    private var cachedSchedules:
        List<CaregiverAssignedSchedule> =
        emptyList()

    private val initialWeekStart =
        startOfWeek(
            todayProvider(),
        )

    private val _uiState =
        MutableStateFlow(
            CaregiverScheduleUiState(
                weekStart =
                    initialWeekStart,
                days =
                    buildCaregiverWeekSections(
                        schedules =
                            emptyList(),
                        requestedWeekStart =
                            initialWeekStart,
                    ),
            ),
        )

    val uiState:
        StateFlow<
            CaregiverScheduleUiState
        > =
        _uiState.asStateFlow()

    init {
        loadSchedules()
    }

    fun loadSchedules() {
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
                val result =
                    assignmentRepository
                        .getAssignedSchedules()

                cachedSchedules =
                    result.schedules

                _uiState.update {
                    current ->

                    current.copy(
                        days =
                            buildCaregiverWeekSections(
                                schedules =
                                    cachedSchedules,
                                requestedWeekStart =
                                    current
                                        .weekStart,
                            ),
                        assignedPatientCount =
                            result
                                .assignedPatientCount,
                        missingScheduleCount =
                            result
                                .missingScheduleCount,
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
                            exception
                                .toLoadMessage(),
                    )
                }
            }
        }
    }

    fun showPreviousWeek() {
        moveWeek(
            weekOffset = -1,
        )
    }

    fun showNextWeek() {
        moveWeek(
            weekOffset = 1,
        )
    }

    fun showCurrentWeek() {
        val currentWeekStart =
            startOfWeek(
                todayProvider(),
            )

        _uiState.update {
            it.copy(
                weekStart =
                    currentWeekStart,
                days =
                    buildCaregiverWeekSections(
                        schedules =
                            cachedSchedules,
                        requestedWeekStart =
                            currentWeekStart,
                    ),
                selectedEvent = null,
            )
        }
    }

    fun selectEvent(
        event: CaregiverScheduleEvent,
    ) {
        _uiState.update {
            it.copy(
                selectedEvent = event,
            )
        }
    }

    fun closeEventDetail() {
        _uiState.update {
            it.copy(
                selectedEvent = null,
            )
        }
    }

    private fun moveWeek(
        weekOffset: Long,
    ) {
        _uiState.update {
            current ->

            val nextWeekStart =
                current.weekStart
                    .plusWeeks(
                        weekOffset,
                    )

            current.copy(
                weekStart =
                    nextWeekStart,
                days =
                    buildCaregiverWeekSections(
                        schedules =
                            cachedSchedules,
                        requestedWeekStart =
                            nextWeekStart,
                    ),
                selectedEvent = null,
            )
        }
    }

    private fun Exception.toLoadMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (code()) {
                    401, 403 ->
                        "로그인 정보가 만료되었거나 일정 조회 권한이 없습니다."

                    404 ->
                        "간병인 또는 일정 정보를 찾을 수 없습니다."

                    else ->
                        "담당 환자의 일정을 불러오지 못했습니다."
                }

            else ->
                "일정을 불러오는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val assignmentRepository:
            CaregiverAssignmentRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    CaregiverScheduleViewModel::
                        class.java,
                )
            ) {
                return CaregiverScheduleViewModel(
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