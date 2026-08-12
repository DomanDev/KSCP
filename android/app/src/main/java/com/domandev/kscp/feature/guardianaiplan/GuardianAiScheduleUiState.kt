package com.domandev.kscp.feature.guardianaiplan

import com.domandev.kscp.data.repository.GuardianAiRequest
import com.domandev.kscp.data.repository.GuardianApprovedAiSchedule
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianSurveyResponseSummary

enum class GuardianAiPlanView {
    VIP,
    WEEKLY,
}

data class GuardianAiScheduleUiState(
    val patients:
        List<GuardianPatient> =
        emptyList(),

    val surveyResponses:
        List<GuardianSurveyResponseSummary> =
        emptyList(),

    val aiRequests:
        List<GuardianAiRequest> =
        emptyList(),

    val approvedSchedules:
        List<GuardianApprovedAiSchedule> =
        emptyList(),

    val selectedPatientId:
        String? = null,

    val selectedScheduleId:
        String? = null,

    val selectedView:
        GuardianAiPlanView =
        GuardianAiPlanView.WEEKLY,

    val isLoading:
        Boolean = true,

    val isRequesting:
        Boolean = false,

    val isRefreshing:
        Boolean = false,

    val isSurveyStateAvailable:
        Boolean = false,

    val isAiRequestStateAvailable:
        Boolean = false,

    val errorMessage:
        String? = null,

    val warningMessage:
        String? = null,

    val feedbackMessage:
        String? = null,
) {
    val selectedPatient:
        GuardianPatient?
        get() =
            patients.firstOrNull {
                it.id ==
                    selectedPatientId
            }

    val selectedSurveyResponse:
        GuardianSurveyResponseSummary?
        get() {
            val patientId =
                selectedPatientId
                    ?: return null

            return surveyResponses
                .filter {
                    it.patientId ==
                        patientId
                }
                .maxByOrNull {
                    it.updatedAt
                }
        }

    val selectedAiRequest:
        GuardianAiRequest?
        get() {
            val responseId =
                selectedSurveyResponse
                    ?.id
                    ?: return null

            return aiRequests
                .filter {
                    it.surveyResponseId ==
                        responseId
                }
                .maxByOrNull {
                    it.createdAt
                }
        }

    val selectedPatientSchedules:
        List<GuardianApprovedAiSchedule>
        get() {
            val patientId =
                selectedPatientId
                    ?: return emptyList()

            return approvedSchedules
                .filter {
                    it.patientId ==
                        patientId
                }
        }

    val selectedSchedule:
        GuardianApprovedAiSchedule?
        get() {
            val schedules =
                selectedPatientSchedules

            return schedules
                .firstOrNull {
                    it.id ==
                        selectedScheduleId
                }
                ?: schedules
                    .firstOrNull()
        }

    val canRequestSchedule:
        Boolean
        get() {
            if (
                !isSurveyStateAvailable ||
                !isAiRequestStateAvailable ||
                selectedSurveyResponse ==
                null ||
                isRequesting
            ) {
                return false
            }

            val request =
                selectedAiRequest

            return (
                request == null ||
                    request.status ==
                    "COMPLETED"
            )
        }
}