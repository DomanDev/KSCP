package com.domandev.kscp.feature.assignment

import android.util.Log
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverAssignmentScheduleViewModel(
    private val assignmentRepository:
        CaregiverAssignmentRepository,
    private val assignmentId: String,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverAssignmentScheduleUiState(),
        )

    val uiState:
        StateFlow<CaregiverAssignmentScheduleUiState> =
        _uiState.asStateFlow()

    init {
        loadSchedule()
    }

    fun loadSchedule() {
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
                val schedule =
                    assignmentRepository
                        .getAssignmentSchedule(
                            assignmentId,
                        )

                _uiState.value =
                    CaregiverAssignmentScheduleUiState(
                        schedule = schedule,
                        isLoading = false,
                    )
            } catch (
                exception: Exception
            ) {
                Log.e(
                    "CaregiverSchedule",
                    "배정 케어 일정 조회 실패: assignmentId=$assignmentId",
                    exception,
                )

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

    private fun Exception.toUserMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException -> {
                when (code()) {
                    401, 403 ->
                        "로그인 정보가 만료되었거나 이 일정에 접근할 권한이 없습니다."

                    404 ->
                        "승인된 케어 일정을 찾을 수 없습니다."

                    409 ->
                        "거절되거나 취소된 배정에서는 케어 일정을 확인할 수 없습니다."

                    else ->
                        "케어 일정을 불러오지 못했습니다."
                }
            }

            else ->
                "케어 일정을 처리하는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val assignmentRepository:
            CaregiverAssignmentRepository,
        private val assignmentId: String,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {
            if (
                modelClass.isAssignableFrom(
                    CaregiverAssignmentScheduleViewModel::
                        class.java,
                )
            ) {
                return CaregiverAssignmentScheduleViewModel(
                    assignmentRepository =
                        assignmentRepository,
                    assignmentId =
                        assignmentId,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}