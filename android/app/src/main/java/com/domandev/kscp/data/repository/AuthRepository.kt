package com.domandev.kscp.data.repository

import com.domandev.kscp.core.network.AccessTokenProvider
import com.domandev.kscp.data.remote.api.AuthApi
import com.domandev.kscp.data.remote.dto.DevLoginRequestDto
import com.domandev.kscp.data.remote.dto.LoginRequestDto
import com.domandev.kscp.data.remote.dto.RegisterRequestDto
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.remote.dto.UserUpdateRequestDto
import retrofit2.HttpException

enum class AndroidUserRole(
    val apiValue: String,
) {
    GUARDIAN("GUARDIAN"),
    CAREGIVER("CAREGIVER"),
}

class AuthRepository(
    private val authApi: AuthApi,
    private val tokenProvider:
        AccessTokenProvider,
) {

    suspend fun login(
        email: String,
        password: String,
    ): UserDto {
        val tokenResponse =
            authApi.login(
                LoginRequestDto(
                    email = email,
                    password = password,
                ),
            )

        tokenProvider.updateToken(
            tokenResponse.accessToken,
        )

        return try {
            authApi.getMe()
        } catch (
            exception: Exception
        ) {
            tokenProvider.clearToken()
            throw exception
        }
    }

    suspend fun devLogin(
        role: AndroidUserRole,
    ): UserDto {
        val tokenResponse =
            authApi.devLogin(
                DevLoginRequestDto(
                    role = role.apiValue,
                ),
            )

        tokenProvider.updateToken(
            tokenResponse.accessToken,
        )

        return try {
            authApi.getMe()
        } catch (
            exception: Exception
        ) {
            tokenProvider.clearToken()
            throw exception
        }
    }

    suspend fun register(
        name: String,
        email: String,
        password: String,
        role: AndroidUserRole,
    ): UserDto {
        return authApi.register(
            RegisterRequestDto(
                name = name,
                email = email,
                password = password,
                role = role.apiValue,
            ),
        )
    }

    suspend fun restoreSession():
        UserDto? {
        val storedToken =
            tokenProvider.getToken()

        if (storedToken.isNullOrBlank()) {
            return null
        }

        return try {
            authApi.getMe()
        } catch (
            exception: HttpException
        ) {
            if (
                exception.code() == 401 ||
                exception.code() == 403
            ) {
                tokenProvider.clearToken()
                null
            } else {
                throw exception
            }
        }
    }

    suspend fun getMe(): UserDto {
        return authApi.getMe()
    }

    suspend fun updateProfile(
        name: String,
        phone: String?,
        birthDate: String?,
        gender: String?,
        address: String?,
    ): UserDto {
        return authApi.updateMe(
            UserUpdateRequestDto(
                name = name,
                phone = phone,
                birthDate = birthDate,
                gender = gender,
                address = address,
            ),
        )
    }

    fun logout() {
        tokenProvider.clearToken()
    }
}