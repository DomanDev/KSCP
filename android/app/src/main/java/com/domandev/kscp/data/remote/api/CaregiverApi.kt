package com.domandev.kscp.data.remote.api

import com.domandev.kscp.data.remote.dto.CaregiverAssignmentDto
import com.domandev.kscp.data.remote.dto.CaregiverAssignmentScheduleDto
import com.domandev.kscp.data.remote.dto.CaregiverProfileDto
import com.domandev.kscp.data.remote.dto.CaregiverProfileUpdateRequestDto
import com.domandev.kscp.data.remote.dto.CaregiverAssignedPatientDto
import com.domandev.kscp.data.remote.dto.CaregiverSurveySummaryDto
import com.domandev.kscp.data.remote.dto.CaregiverCareRecordDto
import com.domandev.kscp.data.remote.dto.ScheduleChecklistUpsertRequestDto
import com.domandev.kscp.data.remote.dto.DailyCareRecordUpsertRequestDto
import com.domandev.kscp.data.remote.dto.GuardianCompletedCareHistoryDto as CaregiverCompletedCareHistoryDto
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.PUT

interface CaregiverApi {

    @GET("api/caregivers/me")
    suspend fun getMyProfile():
        CaregiverProfileDto

    @PATCH("api/caregivers/me")
    suspend fun updateMyProfile(
        @Body request:
            CaregiverProfileUpdateRequestDto,
    ): CaregiverProfileDto

    @GET(
        "api/caregivers/assignments/received",
    )
    suspend fun getReceivedAssignments(
        @Query("limit")
        limit: Int = 100,
    ): List<CaregiverAssignmentDto>

    @GET(
        "api/caregivers/assignments/{assignmentId}/schedule",
    )
    suspend fun getAssignmentSchedule(
        @Path("assignmentId")
        assignmentId: String,
    ): CaregiverAssignmentScheduleDto

    @GET("api/caregivers/care-records/daily")
    suspend fun getDailyCareRecord(
        @Query("assignment_id")
        assignmentId: String,

        @Query("care_date")
        careDate: String,
    ): CaregiverCareRecordDto

    @PUT(
        "api/caregivers/care-records/daily",
    )
    suspend fun upsertDailyCareRecord(
        @Body request:
            DailyCareRecordUpsertRequestDto,
    ): CaregiverCareRecordDto

    @PUT(
        "api/caregivers/care-records/daily/schedule-checklist",
    )
    suspend fun upsertDailyScheduleChecklist(
        @Body request:
            ScheduleChecklistUpsertRequestDto,
    ): CaregiverCareRecordDto

    @GET("api/caregivers/patients")
    suspend fun getAssignedPatients():
        List<CaregiverAssignedPatientDto>

    @GET(
        "api/caregivers/patients/{patientId}",
    )
    suspend fun getAssignedPatient(
        @Path("patientId")
        patientId: String,
    ): CaregiverAssignedPatientDto

    @GET(
        "api/caregivers/patients/{patientId}/survey-summary",
    )
    suspend fun getAssignedPatientSurveySummary(
        @Path("patientId")
        patientId: String,
    ): CaregiverSurveySummaryDto

    @PATCH(
        "api/caregivers/assignments/{assignmentId}/accept",
    )
    suspend fun acceptAssignment(
        @Path("assignmentId")
        assignmentId: String,
    ): CaregiverAssignmentDto

    @PATCH(
        "api/caregivers/assignments/{assignmentId}/reject",
    )
    suspend fun rejectAssignment(
        @Path("assignmentId")
        assignmentId: String,
    ): CaregiverAssignmentDto

    @PATCH(
        "api/caregivers/assignments/{assignmentId}/start",
    )
    suspend fun startAssignment(
        @Path("assignmentId")
        assignmentId: String,
    ): CaregiverAssignmentDto

    @PATCH(
        "api/caregivers/assignments/{assignmentId}/request-completion",
    )
    suspend fun requestAssignmentCompletion(
        @Path("assignmentId")
        assignmentId: String,
    ): CaregiverAssignmentDto

    @GET(
        "api/caregivers/completed-assignments/{assignmentId}",
    )
    suspend fun getCompletedCareHistory(
        @Path("assignmentId")
        assignmentId:
            String,
    ): CaregiverCompletedCareHistoryDto
}