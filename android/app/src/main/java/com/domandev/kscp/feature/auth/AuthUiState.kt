package com.domandev.kscp.feature.auth

import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AndroidUserRole

data class AuthUiState(
    val email: String = "",
    val password: String = "",

    val registerName: String = "",
    val registerEmail: String = "",
    val registerPassword: String = "",
    val registerPasswordConfirmation:
        String = "",
    val registerRole: AndroidUserRole =
        AndroidUserRole.GUARDIAN,
    val agreedToTerms: Boolean = false,
    val agreedToPrivacy: Boolean = false,

    val isLoading: Boolean = false,
    val errorMessage: String? = null,

    val isSessionRestoring: Boolean =
        true,
    val sessionRestoreFailed: Boolean =
        false,
    val sessionErrorMessage: String? =
        null,

    val currentUser: UserDto? = null,
    val authenticatedRole:
        AndroidUserRole? = null,
)