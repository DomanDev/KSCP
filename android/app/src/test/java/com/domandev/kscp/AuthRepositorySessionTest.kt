package com.domandev.kscp

import com.domandev.kscp.core.network.InMemoryAccessTokenProvider
import com.domandev.kscp.core.network.NetworkFactory
import com.domandev.kscp.data.repository.AuthRepository
import java.util.UUID
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

class AuthRepositorySessionTest {

    private lateinit var server:
        MockWebServer

    private lateinit var tokenProvider:
        InMemoryAccessTokenProvider

    private lateinit var repository:
        AuthRepository

    @Before
    fun setUp() {
        server =
            MockWebServer().apply {
                start()
            }

        tokenProvider =
            InMemoryAccessTokenProvider()

        val authApi =
            NetworkFactory.createAuthApi(
                baseUrl =
                    server.url("/")
                        .toString(),
                tokenProvider =
                    tokenProvider,
                enableLogging = false,
            )

        repository =
            AuthRepository(
                authApi = authApi,
                tokenProvider =
                    tokenProvider,
            )
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun restoreSessionLoadsUserWithStoredToken() =
        runBlocking {
            tokenProvider.updateToken(
                "stored-token",
            )

            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setHeader(
                        "Content-Type",
                        "application/json",
                    )
                    .setBody(
                        """
                        {
                          "id": "${UUID.randomUUID()}",
                          "email": "guardian@test.com",
                          "name": "보호자",
                          "phone": null,
                          "birth_date": null,
                          "gender": null,
                          "address": null,
                          "role": "GUARDIAN",
                          "is_active": true,
                          "is_verified": true,
                          "created_at": "2026-08-04T00:00:00",
                          "updated_at": "2026-08-04T00:00:00"
                        }
                        """.trimIndent(),
                    ),
            )

            val user =
                repository.restoreSession()

            assertEquals(
                "GUARDIAN",
                user?.role,
            )

            val request =
                server.takeRequest()

            assertEquals(
                "/api/auth/me",
                request.path,
            )

            assertEquals(
                "Bearer stored-token",
                request.getHeader(
                    "Authorization",
                ),
            )
        }

    @Test
    fun restoreSessionClearsExpiredToken() =
        runBlocking {
            tokenProvider.updateToken(
                "expired-token",
            )

            server.enqueue(
                MockResponse()
                    .setResponseCode(401)
                    .setHeader(
                        "Content-Type",
                        "application/json",
                    )
                    .setBody(
                        """
                        {
                          "detail": "Invalid token"
                        }
                        """.trimIndent(),
                    ),
            )

            val user =
                repository.restoreSession()

            assertNull(user)
            assertNull(
                tokenProvider.getToken(),
            )
        }
}