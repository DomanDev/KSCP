package com.domandev.kscp.core.network

import com.domandev.kscp.data.remote.api.AuthApi
import com.domandev.kscp.data.remote.api.CaregiverApi
import java.util.concurrent.TimeUnit
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory

object NetworkFactory {

    private val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
        isLenient = false
    }

    fun createRetrofit(
        baseUrl: String,
        tokenProvider: AccessTokenProvider,
        enableLogging: Boolean,
    ): Retrofit {
        require(baseUrl.endsWith("/")) {
            "API Base URL은 /로 끝나야 합니다."
        }

        val okHttpBuilder =
            OkHttpClient.Builder()
                .connectTimeout(
                    45,
                    TimeUnit.SECONDS,
                )
                .readTimeout(
                    60,
                    TimeUnit.SECONDS,
                )
                .writeTimeout(
                    60,
                    TimeUnit.SECONDS,
                )
                .addInterceptor(
                    AuthInterceptor(
                        tokenProvider,
                    ),
                )

        if (enableLogging) {
            val loggingInterceptor =
                HttpLoggingInterceptor()
                    .apply {
                        level =
                            HttpLoggingInterceptor
                                .Level.BASIC

                        redactHeader(
                            "Authorization",
                        )
                    }

            okHttpBuilder.addInterceptor(
                loggingInterceptor,
            )
        }

        return Retrofit.Builder()
            .baseUrl(baseUrl)
            .client(okHttpBuilder.build())
            .addConverterFactory(
                json.asConverterFactory(
                    "application/json"
                        .toMediaType(),
                ),
            )
            .build()
    }

    fun createAuthApi(
        baseUrl: String,
        tokenProvider: AccessTokenProvider,
        enableLogging: Boolean,
    ): AuthApi {
        return createRetrofit(
            baseUrl = baseUrl,
            tokenProvider = tokenProvider,
            enableLogging = enableLogging,
        ).create(AuthApi::class.java)
    }

    fun createCaregiverApi(
        baseUrl: String,
        tokenProvider: AccessTokenProvider,
        enableLogging: Boolean,
    ): CaregiverApi {
        return createRetrofit(
            baseUrl = baseUrl,
            tokenProvider = tokenProvider,
            enableLogging = enableLogging,
        ).create(CaregiverApi::class.java)
    }
}