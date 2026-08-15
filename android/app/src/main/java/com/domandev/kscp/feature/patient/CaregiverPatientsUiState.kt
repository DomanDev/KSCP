package com.domandev.kscp.feature.patient

import com.domandev.kscp.data.repository.CaregiverAssignedPatient
import com.domandev.kscp.data.repository.CaregiverAssignment

enum class CaregiverPatientAction {
    START,
    REQUEST_COMPLETION,
}

data class CaregiverManagedPatient(
    val patient: CaregiverAssignedPatient,
    val assignment: CaregiverAssignment,
)

data class CaregiverPatientsUiState(
    val patients: List<CaregiverManagedPatient> =
        emptyList(),

    val isLoading: Boolean =
        false,

    val hasLoaded: Boolean =
        false,

    val processingAssignmentId: String? =
        null,

    val errorMessage: String? =
        null,

    val successMessage: String? =
        null,
)