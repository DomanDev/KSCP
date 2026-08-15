package com.domandev.kscp.feature.patient

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import java.io.IOException
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import retrofit2.HttpException

class CaregiverPatientsViewModel(
    private val patientRepository:
        CaregiverPatientRepository,

    private val assignmentRepository:
        CaregiverAssignmentRepository,

    private val todayProvider: () -> String = {
        LocalDate.now(
            ZoneId.of("Asia/Seoul"),
        ).toString()
    },
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            CaregiverPatientsUiState(),
        )

    val uiState:
        StateFlow<CaregiverPatientsUiState> =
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
                    successMessage = null,
                )
            }

            try {
                val rows =
                    loadManagedPatients()

                _uiState.update {
                    it.copy(
                        patients = rows,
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
                            exception.toLoadMessage(),
                    )
                }
            }
        }
    }

    fun performAction(
        assignmentId: String,
        action: CaregiverPatientAction,
    ) {
        val currentState =
            _uiState.value

        if (
            currentState.processingAssignmentId !=
            null
        ) {
            return
        }

        val row =
            currentState.patients
                .firstOrNull {
                    it.assignment.id ==
                        assignmentId
                }
                ?: return

        validateAction(
            assignment =
                row.assignment,
            action =
                action,
        )?.let {
            message ->

            _uiState.update {
                it.copy(
                    errorMessage = message,
                    successMessage = null,
                )
            }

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
                        CaregiverPatientAction.START ->
                            assignmentRepository
                                .startAssignment(
                                    assignmentId,
                                )

                        CaregiverPatientAction
                            .REQUEST_COMPLETION ->
                            assignmentRepository
                                .requestCompletion(
                                    assignmentId,
                                )
                    }

                val localRows =
                    _uiState.value
                        .patients
                        .map {
                            current ->

                            if (
                                current.assignment.id !=
                                updatedAssignment.id
                            ) {
                                current
                            } else {
                                current.copy(
                                    assignment =
                                        updatedAssignment,

                                    patient =
                                        current.patient.copy(
                                            assignmentStatus =
                                                updatedAssignment.status,

                                            careStatus =
                                                updatedAssignment.status,
                                        ),
                                )
                            }
                        }

                val refreshedRows =
                    try {
                        loadManagedPatients()
                    } catch (
                        _: Exception
                    ) {
                        localRows
                    }

                _uiState.update {
                    it.copy(
                        patients =
                            refreshedRows,

                        processingAssignmentId =
                            null,

                        successMessage =
                            when (action) {
                                CaregiverPatientAction.START ->
                                    "${row.patient.patientName} 환자의 돌봄을 시작했습니다."

                                CaregiverPatientAction
                                    .REQUEST_COMPLETION ->
                                    "${row.patient.patientName} 환자의 돌봄 완료 확인을 보호자에게 요청했습니다."
                            },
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

    private suspend fun loadManagedPatients():
        List<CaregiverManagedPatient> {

        val patients =
            patientRepository
                .getAssignedPatients()

        val assignments =
            assignmentRepository
                .getReceivedAssignments()

        val assignmentById =
            assignments.associateBy {
                it.id
            }

        return patients
            .mapNotNull {
                patient ->

                assignmentById[
                    patient.assignmentId
                ]?.let {
                    assignment ->

                    CaregiverManagedPatient(
                        patient =
                            patient,
                        assignment =
                            assignment,
                    )
                }
            }
            .sortedWith(
                compareByDescending<
                    CaregiverManagedPatient
                > {
                    it.assignment.status ==
                        CaregiverAssignment
                            .STATUS_ACTIVE
                }.thenBy {
                    it.patient.patientName
                },
            )
    }

    private fun validateAction(
        assignment: CaregiverAssignment,
        action: CaregiverPatientAction,
    ): String? {

        val today =
            todayProvider()

        return when (action) {
            CaregiverPatientAction.START -> {
                when {
                    assignment.status !=
                        CaregiverAssignment
                            .STATUS_ACCEPTED ->
                        "수락된 배정만 돌봄을 시작할 수 있습니다."

                    today <
                        assignment.startDate ||
                        today >
                        assignment.endDate ->
                        "배정 시작일부터 종료일 사이에만 돌봄을 시작할 수 있습니다."

                    else ->
                        null
                }
            }

            CaregiverPatientAction
                .REQUEST_COMPLETION -> {

                when {
                    assignment.status !=
                        CaregiverAssignment
                            .STATUS_ACTIVE ->
                        "진행 중인 돌봄만 완료 요청할 수 있습니다."

                    assignment
                        .isCompletionRequested ->
                        "이미 보호자에게 돌봄 완료 확인을 요청했습니다."

                    today <
                        assignment.endDate ->
                        "배정 종료일 이후부터 돌봄 완료를 요청할 수 있습니다."

                    else ->
                        null
                }
            }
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
                        "로그인 정보가 만료되었거나 담당 환자 조회 권한이 없습니다."

                    else ->
                        "담당 환자를 불러오지 못했습니다."
                }

            else ->
                "담당 환자를 불러오는 중 오류가 발생했습니다."
        }
    }

    private fun Exception.toActionMessage(
        action: CaregiverPatientAction,
    ): String {

        if (
            this is HttpException &&
            code() == 409
        ) {
            return "배정 상태가 변경되었습니다. 최신 상태를 다시 확인해 주세요."
        }

        return when (action) {
            CaregiverPatientAction.START ->
                "돌봄을 시작하지 못했습니다."

            CaregiverPatientAction
                .REQUEST_COMPLETION ->
                "돌봄 완료 요청을 처리하지 못했습니다."
        }
    }

    class Factory(
        private val patientRepository:
            CaregiverPatientRepository,

        private val assignmentRepository:
            CaregiverAssignmentRepository,
    ) : ViewModelProvider.Factory {

        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(
            modelClass: Class<T>,
        ): T {

            if (
                modelClass.isAssignableFrom(
                    CaregiverPatientsViewModel::
                        class.java,
                )
            ) {
                return CaregiverPatientsViewModel(
                    patientRepository =
                        patientRepository,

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