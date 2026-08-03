package com.domandev.kscp.data.remote.api

import com.domandev.kscp.data.remote.dto.DevLoginRequestDto
import com.domandev.kscp.data.remote.dto.DevLoginResponseDto
import com.domandev.kscp.data.remote.dto.LoginRequestDto
import com.domandev.kscp.data.remote.dto.RegisterRequestDto
import com.domandev.kscp.data.remote.dto.TokenResponseDto
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.remote.dto.UserUpdateRequestDto
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST

interface AuthApi {

    @POST("api/auth/login")
    suspend fun login(
        @Body request: LoginRequestDto,
    ): TokenResponseDto

    @POST("api/auth/register")
    suspend fun register(
        @Body request: RegisterRequestDto,
    ): UserDto

    @POST("api/auth/dev-login")
    suspend fun devLogin(
        @Body request: DevLoginRequestDto,
    ): DevLoginResponseDto

    @GET("api/auth/me")
    suspend fun getMe(): UserDto

    @PATCH("api/auth/me")
    suspend fun updateMe(
        @Body request: UserUpdateRequestDto,
    ): UserDto
}