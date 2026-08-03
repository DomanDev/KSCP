package com.domandev.kscp.data.remote.api

import com.domandev.kscp.data.remote.dto.CaregiverProfileDto
import com.domandev.kscp.data.remote.dto.CaregiverProfileUpdateRequestDto
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH

interface CaregiverApi {

    @GET("api/caregivers/me")
    suspend fun getMyProfile():
        CaregiverProfileDto

    @PATCH("api/caregivers/me")
    suspend fun updateMyProfile(
        @Body request:
            CaregiverProfileUpdateRequestDto,
    ): CaregiverProfileDto
}