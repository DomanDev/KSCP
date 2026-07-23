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
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class AuthRepositoryTest {

    private lateinit var server:
        MockWebServer

    private lateinit var repository:
        AuthRepository

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()

        val tokenProvider =
            InMemoryAccessTokenProvider()

        val authApi =
            NetworkFactory.createAuthApi(
                baseUrl =
                    server.url("/").toString(),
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
    fun loginStoresTokenAndLoadsCurrentUser() =
        runBlocking {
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
                          "access_token": "test-token",
                          "token_type": "bearer"
                        }
                        """.trimIndent(),
                    ),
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
                          "created_at": "2026-07-23T00:00:00",
                          "updated_at": "2026-07-23T00:00:00"
                        }
                        """.trimIndent(),
                    ),
            )

            val user =
                repository.login(
                    email =
                        "guardian@test.com",
                    password =
                        "test1234!",
                )

            assertEquals(
                "GUARDIAN",
                user.role,
            )

            val loginRequest =
                server.takeRequest()

            assertEquals(
                "/api/auth/login",
                loginRequest.path,
            )

            assertTrue(
                loginRequest.body
                    .readUtf8()
                    .contains(
                        "guardian@test.com",
                    ),
            )

            val meRequest =
                server.takeRequest()

            assertEquals(
                "/api/auth/me",
                meRequest.path,
            )

            assertEquals(
                "Bearer test-token",
                meRequest.getHeader(
                    "Authorization",
                ),
            )
        }
}