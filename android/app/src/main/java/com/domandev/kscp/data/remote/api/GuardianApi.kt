package com.domandev.kscp.data.remote.api

import com.domandev.kscp.data.remote.dto.GuardianPatientDto
import retrofit2.http.GET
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
}