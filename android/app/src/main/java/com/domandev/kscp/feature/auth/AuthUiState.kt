package com.domandev.kscp.feature.auth

import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AndroidUserRole

data class AuthUiState(
    val email: String = "",
    val password: String = "",
    val isLoading: Boolean = false,
    val errorMessage: String? = null,
    val currentUser: UserDto? = null,
    val authenticatedRole: AndroidUserRole? = null,
)