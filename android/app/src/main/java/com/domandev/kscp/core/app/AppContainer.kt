package com.domandev.kscp.core.app

import com.domandev.kscp.BuildConfig
import com.domandev.kscp.core.network.InMemoryAccessTokenProvider
import com.domandev.kscp.core.network.NetworkFactory
import com.domandev.kscp.data.repository.AuthRepository

class AppContainer {

    private val tokenProvider =
        InMemoryAccessTokenProvider()

    private val authApi =
        NetworkFactory.createAuthApi(
            baseUrl = BuildConfig.API_BASE_URL,
            tokenProvider = tokenProvider,
            enableLogging = BuildConfig.DEBUG,
        )

    val authRepository =
        AuthRepository(
            authApi = authApi,
            tokenProvider = tokenProvider,
        )
}