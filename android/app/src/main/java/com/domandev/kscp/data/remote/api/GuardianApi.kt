package com.domandev.kscp.data.remote.api

import com.domandev.kscp.data.remote.dto.GuardianPatientCreateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianPatientDto
import kotlinx.serialization.json.JsonObject
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path

interface GuardianApi {

    @GET("api/patients")
    suspend fun getMyPatients():
        List<GuardianPatientDto>

    @GET("api/patients/{patientId}")
    suspend fun getMyPatient(
        @Path("patientId")
        patientId: String,
    ): GuardianPatientDto

    @POST("api/patients")
    suspend fun createPatient(
        @Body
        request:
            GuardianPatientCreateRequestDto,
    ): GuardianPatientDto

    @PATCH("api/patients/{patientId}")
    suspend fun updatePatient(
        @Path("patientId")
        patientId: String,
        @Body
        request: JsonObject,
    ): GuardianPatientDto

    @DELETE("api/patients/{patientId}")
    suspend fun deletePatient(
        @Path("patientId")
        patientId: String,
    )
}