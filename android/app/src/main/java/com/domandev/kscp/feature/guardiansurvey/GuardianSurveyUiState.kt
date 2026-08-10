package com.domandev.kscp.feature.guardiansurvey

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

data class GuardianSurveyUiState(
    val survey:
        GuardianSurvey? = null,

    val existingDetail:
        GuardianPatientSurveyDetail? =
        null,

    val answers:
        Map<String, GuardianSurveyAnswerInput> =
        emptyMap(),

    val isLoading:
        Boolean = true,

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