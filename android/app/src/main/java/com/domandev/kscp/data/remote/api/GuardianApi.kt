package com.domandev.kscp.data.remote.api

import com.domandev.kscp.data.remote.dto.GuardianPatientCreateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianPatientDto
import com.domandev.kscp.data.remote.dto.GuardianPatientRegistrationDraftDto
import com.domandev.kscp.data.remote.dto.GuardianPatientRegistrationDraftUpsertDto
import com.domandev.kscp.data.remote.dto.CaregiverProfileDto
import com.domandev.kscp.data.remote.dto.GuardianPatientSurveyDetailDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseCreateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyUpdateRequestDto
import com.domandev.kscp.data.remote.dto.GuardianAiRequestDto
import com.domandev.kscp.data.remote.dto.GuardianSurveyResponseSummaryDto
import com.domandev.kscp.data.remote.dto.GuardianAiResultDto
import com.domandev.kscp.data.remote.dto.GuardianCaregiverReviewListDto
import com.domandev.kscp.data.remote.dto.CaregiverAssignmentDto
import com.domandev.kscp.data.remote.dto.GuardianCaregiverAssignmentCreateDto
import com.domandev.kscp.data.remote.dto.GuardianAiRequestCreateDto
import com.domandev.kscp.data.remote.dto.GuardianCaregiverAssignmentCompleteDto
import com.domandev.kscp.data.remote.dto.GuardianCompletedCareHistoryDto
import com.domandev.kscp.data.remote.dto.GuardianBillingCostPreviewDto
import retrofit2.http.PUT
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query
import kotlinx.serialization.json.JsonObject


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

    @GET("api/patient-registration-drafts/me")
    suspend fun getPatientRegistrationDraft():
        GuardianPatientRegistrationDraftDto

    @PUT("api/patient-registration-drafts/me")
    suspend fun savePatientRegistrationDraft(
        @Body
        request:
            GuardianPatientRegistrationDraftUpsertDto,
    ): GuardianPatientRegistrationDraftDto

    @DELETE("api/patient-registration-drafts/me")
    suspend fun deletePatientRegistrationDraft()

    @GET("api/surveys/active")
    suspend fun getActiveSurvey():
        GuardianSurveyDto

    @GET("api/surveys/{surveyId}")
    suspend fun getSurvey(
        @Path("surveyId")
        surveyId: String,
    ): GuardianSurveyDto

    @GET(
        "api/survey-responses/patients/{patientId}",
    )
    suspend fun getPatientSurvey(
        @Path("patientId")
        patientId: String,
    ): GuardianPatientSurveyDetailDto

    @POST("api/survey-responses")
    suspend fun submitSurveyResponse(
        @Body
        request:
            GuardianSurveyResponseCreateRequestDto,
    ): GuardianSurveyResponseDto

    @PATCH(
        "api/survey-responses/{responseId}",
    )
    suspend fun updatePatientSurvey(
        @Path("responseId")
        responseId: String,

        @Body
        request:
            GuardianSurveyUpdateRequestDto,
    ): GuardianPatientSurveyDetailDto

    @GET("api/survey-responses/me")
    suspend fun getMySurveyResponseSummaries():
        List<GuardianSurveyResponseSummaryDto>

    @GET("api/ai-requests/me")
    suspend fun getMyAiRequests():
        List<GuardianAiRequestDto>

    @POST(
        "api/ai-requests/from-response/{responseId}",
    )
    suspend fun requestAiSchedule(
        @Path("responseId")
        responseId: String,

        @Body
        request:
            GuardianAiRequestCreateDto,
    ): GuardianAiRequestDto

    @GET("api/results/me")
    suspend fun getMyApprovedAiResults():
        List<GuardianAiResultDto>

    @GET("api/caregivers/available")
    suspend fun getAvailableCaregivers(
        @Query("skip")
        skip: Int = 0,

        @Query("limit")
        limit: Int = 100,
    ): List<CaregiverProfileDto>

    @GET("api/caregivers/{caregiverId}")
    suspend fun getAvailableCaregiver(
        @Path("caregiverId")
        caregiverId: String,
    ): CaregiverProfileDto

    @GET(
        "api/caregivers/available/{caregiverId}/reviews",
    )
    suspend fun getAvailableCaregiverReviews(
        @Path("caregiverId")
        caregiverId: String,

        @Query("skip")
        skip: Int = 0,

        @Query("limit")
        limit: Int = 50,
    ): GuardianCaregiverReviewListDto

    @POST("api/caregivers/assignments")
    suspend fun createCaregiverAssignment(
        @Body
        request:
            GuardianCaregiverAssignmentCreateDto,
    ): CaregiverAssignmentDto

    @GET("api/caregivers/assignments/me")
    suspend fun getMyCaregiverAssignments(
        @Query("skip")
        skip: Int = 0,

        @Query("limit")
        limit: Int = 100,
    ): List<CaregiverAssignmentDto>

    @PATCH(
        "api/caregivers/assignments/{assignmentId}/cancel",
    )
    suspend fun cancelCaregiverAssignment(
        @Path("assignmentId")
        assignmentId: String,
    ): CaregiverAssignmentDto

    @POST(
        "api/caregivers/assignments/{assignmentId}/complete",
    )
    suspend fun completeCaregiverAssignment(
        @Path("assignmentId")
        assignmentId:
            String,

        @Body
        request:
            GuardianCaregiverAssignmentCompleteDto,
    ): CaregiverAssignmentDto

    @GET(
        "api/caregivers/assignments/{assignmentId}/completed-history",
    )
    suspend fun getCompletedCareHistory(
        @Path("assignmentId")
        assignmentId:
            String,
    ): GuardianCompletedCareHistoryDto

    @GET(
        "api/guardian/billing/cost-previews",
    )
    suspend fun getGuardianBillingCostPreviews(
        @Query("patient_id")
        patientId:
            String? = null,

        @Query("skip")
        skip:
            Int = 0,

        @Query("limit")
        limit:
            Int = 200,
    ): List<GuardianBillingCostPreviewDto>

}