package com.domandev.kscp.feature.profile

import com.domandev.kscp.data.remote.dto.UserDto

data class ProfileUiState(
    val userId: String = "",
    val email: String = "",
    val role: String = "",

    val name: String = "",
    val phone: String = "",
    val birthDate: String = "",
    val gender: String = "",
    val address: String = "",

    val isSaving: Boolean = false,
    val errorMessage: String? = null,
    val successMessage: String? = null,

    val updatedUser: UserDto? = null,
)