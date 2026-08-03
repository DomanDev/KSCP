package com.domandev.kscp.core.app

import android.content.Context
import com.domandev.kscp.BuildConfig
import com.domandev.kscp.core.network.NetworkFactory
import com.domandev.kscp.core.network.SecureAccessTokenProvider
import com.domandev.kscp.data.repository.AuthRepository

class AppContainer(
    context: Context,
) {

    private val tokenProvider =
        SecureAccessTokenProvider(
            context.applicationContext,
        )

    private val authApi =
        NetworkFactory.createAuthApi(
            baseUrl =
                BuildConfig.API_BASE_URL,
            tokenProvider =
                tokenProvider,
            enableLogging =
                BuildConfig.DEBUG,
        )

    val authRepository =
        AuthRepository(
            authApi = authApi,
            tokenProvider = tokenProvider,
        )
}