package com.domandev.kscp.core.network

import com.domandev.kscp.data.remote.api.AuthApi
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

    fun createAuthApi(
        baseUrl: String,
        tokenProvider:
            AccessTokenProvider,
        enableLogging: Boolean,
    ): AuthApi {
        require(
            baseUrl.endsWith("/"),
        ) {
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
            .create(AuthApi::class.java)
    }
}