package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
data class LoginRequestDto(
    val email: String,
    val password: String,
)

@Serializable
data class RegisterRequestDto(
    val email: String,
    val name: String,
    val password: String,
    val role: String,
)

@Serializable
data class DevLoginRequestDto(
    val role: String,
)

@Serializable
data class UserUpdateRequestDto(
    val name: String? = null,
    val phone: String? = null,

    @SerialName("birth_date")
    val birthDate: String? = null,

    val gender: String? = null,
    val address: String? = null,
)

@Serializable
data class TokenResponseDto(
    @SerialName("access_token")
    val accessToken: String,

    @SerialName("token_type")
    val tokenType: String,
)

@Serializable
data class DevLoginResponseDto(
    @SerialName("access_token")
    val accessToken: String,

    @SerialName("token_type")
    val tokenType: String,

    val role: String,
)

@Serializable
data class UserDto(
    val id: String,
    val email: String,
    val name: String? = null,
    val phone: String? = null,

    @SerialName("birth_date")
    val birthDate: String? = null,

    val gender: String? = null,
    val address: String? = null,
    val role: String,

    @SerialName("is_active")
    val isActive: Boolean,

    @SerialName("is_verified")
    val isVerified: Boolean,

    @SerialName("created_at")
    val createdAt: String,

    @SerialName("updated_at")
    val updatedAt: String,

    @SerialName("last_login_at")
    val lastLoginAt: String? = null,
)