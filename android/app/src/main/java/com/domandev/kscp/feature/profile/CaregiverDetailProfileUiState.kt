package com.domandev.kscp.feature.profile

data class CaregiverDetailProfileUiState(
    val experienceYears: String = "0",
    val introduction: String = "",
    val services: String = "",
    val serviceRegions: String = "",
    val languages: String = "",
    val certifications: String = "",
    val preferredWorkTypes: String = "",
    val baseHourlyRate: String = "0",

    val rating: String? = null,
    val reviewCount: Int = 0,
    val status: String = "",

    val isLoading: Boolean = false,
    val isSaving: Boolean = false,
    val hasLoaded: Boolean = false,

    val errorMessage: String? = null,
    val successMessage: String? = null,
)