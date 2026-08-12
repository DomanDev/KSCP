package com.domandev.kscp.core.app

import android.content.Context
import com.domandev.kscp.BuildConfig
import com.domandev.kscp.core.network.NetworkFactory
import com.domandev.kscp.core.network.SecureAccessTokenProvider
import com.domandev.kscp.data.remote.api.AuthApi
import com.domandev.kscp.data.remote.api.CaregiverApi
import com.domandev.kscp.data.remote.api.GuardianApi
import com.domandev.kscp.data.repository.AuthRepository
import com.domandev.kscp.data.repository.CaregiverRepository
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.remote.api.NotificationApi
import com.domandev.kscp.data.repository.NotificationRepository

class AppContainer(
    context: Context,
) {

    private val tokenProvider =
        SecureAccessTokenProvider(
            context.applicationContext,
        )

    private val retrofit =
        NetworkFactory.createRetrofit(
            baseUrl =
                BuildConfig.API_BASE_URL,
            tokenProvider =
                tokenProvider,
            enableLogging =
                BuildConfig.DEBUG,
        )

    private val authApi =
        retrofit.create(
            AuthApi::class.java,
        )

    private val caregiverApi =
        retrofit.create(
            CaregiverApi::class.java,
        )

    private val guardianApi =
        retrofit.create(
            GuardianApi::class.java,
        )

    private val notificationApi =
        retrofit.create(
            NotificationApi::class.java,
        )

    val authRepository =
        AuthRepository(
            authApi = authApi,
            tokenProvider = tokenProvider,
        )

    val caregiverRepository =
        CaregiverRepository(
            caregiverApi =
                caregiverApi,
        )

    val caregiverAssignmentRepository =
        CaregiverAssignmentRepository(
            caregiverApi =
                caregiverApi,
        )

    val caregiverPatientRepository =
        CaregiverPatientRepository(
            caregiverApi =
                caregiverApi,
        )

    val caregiverCareRecordRepository =
        CaregiverCareRecordRepository(
            caregiverApi =
                caregiverApi,
        )

    val guardianPatientRepository =
        GuardianPatientRepository(
            guardianApi =
                guardianApi,
        )
    
    val guardianSurveyRepository =
        GuardianSurveyRepository(
            guardianApi =
                guardianApi,
        )

    val guardianCaregiverRepository =
        GuardianCaregiverRepository(
            guardianApi =
                guardianApi,
        )

    val notificationRepository =
        NotificationRepository(
            notificationApi =
                notificationApi,
        )
}