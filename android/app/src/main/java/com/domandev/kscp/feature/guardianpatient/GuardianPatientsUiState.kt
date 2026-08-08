package com.domandev.kscp.feature.guardianpatient

import com.domandev.kscp.data.repository.GuardianPatient

data class GuardianPatientsUiState(
    val patients:
        List<GuardianPatient> =
        emptyList(),

    val selectedPatient:
        GuardianPatient? = null,

    val isLoading: Boolean = false,

    val isDetailLoading:
        Boolean = false,

    val hasLoaded: Boolean = false,

    val errorMessage:
        String? = null,

    val detailErrorMessage:
        String? = null,
)