package com.domandev.kscp.feature.guardiansurvey

import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientSurveyDetail
import com.domandev.kscp.data.repository.GuardianSurvey

data class GuardianSurveyAnswerInput(
    val text: String = "",
    val selectedChoices:
        Set<String> =
        emptySet(),
    val booleanValue:
        Boolean? = null,
)

data class GuardianSurveyProfileInput(
    val primaryGuardianName:
        String = "",

    val primaryGuardianPhone:
        String = "",

    val safetyDevices:
        Set<String> =
        emptySet(),

    val emergencyDecision:
        String = "",
)

data class GuardianSurveyUiState(
    val patient:
        GuardianPatient? = null,

    val survey:
        GuardianSurvey? = null,

    val existingDetail:
        GuardianPatientSurveyDetail? =
        null,

    val answers:
        Map<
            String,
            GuardianSurveyAnswerInput
        > =
        emptyMap(),

    val profileInput:
        GuardianSurveyProfileInput =
        GuardianSurveyProfileInput(),

    val isLoading:
        Boolean = true,

    val isEditingExistingSurvey:
        Boolean = false,

    val hasEditDraftChanges:
        Boolean = false,

    val isSubmitting:
        Boolean = false,

    val errorMessage:
        String? = null,

    val successMessage:
        String? = null,
) {
    val hasExistingSurvey:
        Boolean
        get() =
            existingDetail != null
}