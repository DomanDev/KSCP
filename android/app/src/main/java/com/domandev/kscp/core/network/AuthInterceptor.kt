package com.domandev.kscp.core.network

import okhttp3.Interceptor
import okhttp3.Response

class AuthInterceptor(
    private val tokenProvider:
        AccessTokenProvider,
) : Interceptor {

    override fun intercept(
        chain: Interceptor.Chain,
    ): Response {
        val originalRequest =
            chain.request()

        val token =
            tokenProvider.getToken()

        if (token.isNullOrBlank()) {
            return chain.proceed(
                originalRequest,
            )
        }

        val authenticatedRequest =
            originalRequest
                .newBuilder()
                .header(
                    "Authorization",
                    "Bearer $token",
                )
                .build()

        return chain.proceed(
            authenticatedRequest,
        )
    }
}