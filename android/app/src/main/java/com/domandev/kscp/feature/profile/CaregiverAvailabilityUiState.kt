package com.domandev.kscp.feature.profile

data class CaregiverAvailabilityUiState(
    val availability:
        Map<String, Set<Int>> =
        emptyMap(),

    val isLoading: Boolean = false,
    val isSaving: Boolean = false,
    val hasLoaded: Boolean = false,

    val errorMessage: String? = null,
    val successMessage: String? = null,
)