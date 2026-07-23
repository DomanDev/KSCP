package com.domandev.kscp.core.network

interface AccessTokenProvider {

    fun getToken(): String?

    fun updateToken(
        token: String,
    )

    fun clearToken()
}

class InMemoryAccessTokenProvider :
    AccessTokenProvider {

    @Volatile
    private var accessToken: String? = null

    override fun getToken(): String? {
        return accessToken
    }

    override fun updateToken(
        token: String,
    ) {
        accessToken = token
    }

    override fun clearToken() {
        accessToken = null
    }
}