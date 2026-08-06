package com.domandev.kscp.feature.patient

import com.domandev.kscp.data.repository.CaregiverAssignedPatient
import com.domandev.kscp.data.repository.CaregiverSurveySummary

data class CaregiverPatientDetailUiState(
    val patient:
        CaregiverAssignedPatient? =
        null,

    val surveySummary:
        CaregiverSurveySummary? =
        null,

    val isLoading: Boolean = false,
    val hasLoaded: Boolean = false,

    val errorMessage: String? = null,
    val surveyMessage: String? = null,
)