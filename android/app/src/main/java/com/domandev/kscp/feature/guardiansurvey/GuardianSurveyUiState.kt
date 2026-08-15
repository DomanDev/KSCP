package com.domandev.kscp.feature.guardiansurvey

import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientSurveyDetail
import com.domandev.kscp.data.repository.GuardianSurvey
import com.domandev.kscp.feature.guardianpatient.GuardianPatientRegistrationFormState

data class GuardianSurveyUiState(
    val patient:
        GuardianPatient? = null,

    val survey:
        GuardianSurvey? = null,

    val existingDetail:
        GuardianPatientSurveyDetail? =
        null,

    val form:
        GuardianPatientRegistrationFormState =
        GuardianPatientRegistrationFormState(),

    val isLoading:
        Boolean = true,

    val isEditingExistingSurvey:
        Boolean = false,

    val hasEditDraftChanges:
        Boolean = false,

    val isSubmitting:
        Boolean = false,

    val validationStepIndex:
        Int? = null,

    val errorMessage:
        String? = null,

    val successMessage:
        String? = null,
) {
    val hasExistingSurvey:
        Boolean
        get() =
            existingDetail !=
                null
}