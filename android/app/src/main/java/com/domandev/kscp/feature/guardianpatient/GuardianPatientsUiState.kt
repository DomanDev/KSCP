package com.domandev.kscp.feature.guardianpatient

import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianCaregiverAssignment

data class GuardianPatientCreateFormState(
    val name:
        String = "",
    val birthDate:
        String = "",
    val gender:
        String = "",
    val relation:
        String = "",
    val phone:
        String = "",
    val diagnosis:
        String = "",
    val address:
        String = "",
    val memo:
        String = "",
)

data class GuardianPatientsUiState(
    val patients:
        List<GuardianPatient> =
        emptyList(),

    val assignments:
        List<GuardianCaregiverAssignment> =
        emptyList(),

    val assignmentWarningMessage:
        String? = null,

    val selectedPatient:
        GuardianPatient? = null,

    val isLoading:
        Boolean = false,

    val isDetailLoading:
        Boolean = false,

    val hasLoaded:
        Boolean = false,

    val errorMessage:
        String? = null,

    val detailErrorMessage:
        String? = null,

    val isCreateDialogOpen:
        Boolean = false,

    val createForm:
        GuardianPatientRegistrationFormState =
        GuardianPatientRegistrationFormState(),

    val registrationStep:
        Int = 0,

    val registrationErrors:
        List<String> =
        emptyList(),

    val isCreating:
        Boolean = false,

    val createErrorMessage:
        String? = null,

    val isEditDialogOpen:
        Boolean = false,

    val editingPatientId:
        String? = null,

    val editForm:
        GuardianPatientCreateFormState =
        GuardianPatientCreateFormState(),

    val isUpdating:
        Boolean = false,

    val editErrorMessage:
        String? = null,

    val deleteTarget:
        GuardianPatient? = null,

    val isDeleting:
        Boolean = false,

    val deleteErrorMessage:
        String? = null,

    val isDraftLoading:
        Boolean = false,

    val isDraftSaving:
        Boolean = false,

    val isDraftDeleting:
        Boolean = false,

    val hasRegistrationDraft:
        Boolean = false,

    val draftUpdatedAt:
        String? = null,

    val draftStatusMessage:
        String? = null,
        
    val surveyTarget:
        GuardianPatient? = null,

    val successMessage:
        String? = null,
)