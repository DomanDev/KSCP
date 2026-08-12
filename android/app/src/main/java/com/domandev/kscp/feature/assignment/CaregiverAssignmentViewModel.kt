package com.domandev.kscp.feature.assignment

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import java.io.IOException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverAssignmentsViewModel(
    private val assignmentRepository:
        CaregiverAssignmentRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverAssignmentsUiState(),
        )

    val uiState:
        StateFlow<CaregiverAssignmentsUiState> =
        _uiState.asStateFlow()

    init {
        loadAssignments()
    }

    fun loadAssignments() {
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
                val assignments =
                    assignmentRepository
                        .getReceivedAssignments()

                _uiState.update {
                    it.copy(
                        assignments =
                            assignments,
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

    fun selectFilter(
        filter: AssignmentFilter,
    ) {
        _uiState.update {
            it.copy(
                selectedFilter = filter,
            )
        }
    }

    fun selectAssignment(
        assignmentId: String,
    ) {
        _uiState.update {
            it.copy(
                selectedAssignmentId =
                    assignmentId,
                successMessage = null,
            )
        }
    }

    fun closeAssignmentDetail() {
        if (
            _uiState.value
                .processingAssignmentId != null
        ) {
            return
        }

        _uiState.update {
            it.copy(
                selectedAssignmentId =
                    null,
            )
        }
    }

    fun clearMessages() {
        _uiState.update {
            it.copy(
                errorMessage = null,
                successMessage = null,
            )
        }
    }

    fun performAction(
        assignmentId: String,
        action: AssignmentAction,
    ) {
        if (
            _uiState.value
                .processingAssignmentId != null
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    processingAssignmentId =
                        assignmentId,
                    errorMessage = null,
                    successMessage = null,
                )
            }

            try {
                val updatedAssignment =
                    when (action) {
                        AssignmentAction.ACCEPT ->
                            assignmentRepository
                                .acceptAssignment(
                                    assignmentId,
                                )

                        AssignmentAction.REJECT ->
                            assignmentRepository
                                .rejectAssignment(
                                    assignmentId,
                                )

                        AssignmentAction.START ->
                            assignmentRepository
                                .startAssignment(
                                    assignmentId,
                                )

                        AssignmentAction.REQUEST_COMPLETION ->
                            assignmentRepository
                                .requestCompletion(
                                    assignmentId =
                                        assignmentId,
                                )
                    }

                val refreshedAssignments =
                    try {
                        assignmentRepository
                            .getReceivedAssignments()
                    } catch (
                        _: Exception
                    ) {
                        replaceAssignment(
                            current =
                                _uiState
                                    .value
                                    .assignments,
                            updated =
                                updatedAssignment,
                        )
                    }

                _uiState.update {
                    it.copy(
                        assignments =
                            refreshedAssignments,
                        processingAssignmentId =
                            null,
                        successMessage =
                            action.successMessage(),
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        processingAssignmentId =
                            null,
                        errorMessage =
                            exception
                                .toActionMessage(
                                    action,
                                ),
                    )
                }
            }
        }
    }

    fun openCompletedHistory(
        assignmentId:
            String,
    ) {
        val state =
            _uiState.value

        val assignment =
            state.assignments
                .firstOrNull {
                    it.id ==
                        assignmentId
                }
                ?: return

        if (
            assignment.status !=
                CaregiverAssignment
                    .STATUS_COMPLETED ||
            state.isCompletedHistoryLoading
        ) {
            return
        }

        _uiState.update {
            it.copy(
                selectedAssignmentId =
                    null,

                completedHistoryAssignmentId =
                    assignmentId,

                completedHistory =
                    null,

                isCompletedHistoryLoading =
                    true,

                completedHistoryErrorMessage =
                    null,
            )
        }

        viewModelScope.launch {
            try {
                val history =
                    assignmentRepository
                        .getCompletedCareHistory(
                            assignmentId =
                                assignmentId,
                        )

                _uiState.update {
                    current ->

                    if (
                        current
                            .completedHistoryAssignmentId !=
                        assignmentId
                    ) {
                        current
                    } else {
                        current.copy(
                            completedHistory =
                                history,

                            isCompletedHistoryLoading =
                                false,

                            completedHistoryErrorMessage =
                                null,
                        )
                    }
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    current ->

                    if (
                        current
                            .completedHistoryAssignmentId !=
                        assignmentId
                    ) {
                        current
                    } else {
                        current.copy(
                            isCompletedHistoryLoading =
                                false,

                            completedHistoryErrorMessage =
                                exception
                                    .toCompletedHistoryMessage(),
                        )
                    }
                }
            }
        }
    }

    fun closeCompletedHistory() {
        _uiState.update {
            it.copy(
                completedHistoryAssignmentId =
                    null,

                completedHistory =
                    null,

                isCompletedHistoryLoading =
                    false,

                completedHistoryErrorMessage =
                    null,
            )
        }
    }

    private fun replaceAssignment(
        current:
            List<CaregiverAssignment>,
        updated:
            CaregiverAssignment,
    ): List<CaregiverAssignment> {
        return current.map {
            if (it.id == updated.id) {
                updated
            } else {
                it
            }
        }
    }

    private fun AssignmentAction
        .successMessage():
        String {
        return when (this) {
            AssignmentAction.ACCEPT ->
                "배정 요청을 수락했습니다."

            AssignmentAction.REJECT ->
                "배정 요청을 거절했습니다."

            AssignmentAction.START ->
                "환자 돌봄을 시작했습니다."

            AssignmentAction.REQUEST_COMPLETION ->
                "돌봄 완료 확인을 보호자에게 요청했습니다."
        }
    }

    private fun Exception.toLoadMessage():
        String {
        return when (this) {
            is IOException ->
                "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException -> {
                when (code()) {
                    401, 403 ->
                        "로그인 정보가 만료되었거나 접근 권한이 없습니다."

                    404 ->
                        "간병인 프로필을 찾을 수 없습니다."

                    else ->
                        "배정 요청을 불러오지 못했습니다."
                }
            }

            else ->
                "배정 요청을 불러오는 중 오류가 발생했습니다."
        }
    }

    private fun Exception.toActionMessage(
        action: AssignmentAction,
    ): String {
        if (this is IOException) {
            return "서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요."
        }

        if (this is HttpException) {
            return when (code()) {
                401, 403 ->
                    "로그인 정보가 만료되었거나 접근 권한이 없습니다."

                404 ->
                    "해당 배정 요청을 찾을 수 없습니다."

                409 ->
                    when (action) {
                        AssignmentAction.ACCEPT ->
                            "이미 처리된 요청이거나 다른 확정 일정과 시간이 겹쳐 수락할 수 없습니다."

                        AssignmentAction.REJECT ->
                            "이미 처리된 요청은 거절할 수 없습니다."

                        AssignmentAction.START ->
                            "배정 기간이 아니거나 다른 확정 일정과 겹쳐 돌봄을 시작할 수 없습니다."
                            
                        AssignmentAction.REQUEST_COMPLETION ->
                            "돌봄 완료를 요청할 수 없습니다. 배정이 진행 중인지, 배정 종료일이 지났는지 또는 이미 완료 요청을 보냈는지 확인해 주세요."
                    }

                else ->
                    "배정 상태 변경 요청에 실패했습니다."
            }
        }

        return "배정 요청을 처리하는 중 오류가 발생했습니다."
    }

    private fun Exception
        .toCompletedHistoryMessage():
        String {

        return when (
            this
        ) {
            is IOException ->
                "완료된 돌봄 이력을 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (
                    code()
                ) {
                    401, 403 ->
                        "완료된 돌봄 이력을 조회할 권한이 없거나 로그인 정보가 만료되었습니다."

                    404 ->
                        "완료된 돌봄 이력을 찾을 수 없습니다."

                    else ->
                        "완료된 돌봄 이력을 불러오지 못했습니다."
                }

            else ->
                "완료된 돌봄 이력을 불러오는 중 오류가 발생했습니다."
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
                    CaregiverAssignmentsViewModel::
                        class.java,
                )
            ) {
                return CaregiverAssignmentsViewModel(
                    assignmentRepository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}