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

class AuthRepositoryProfileTest {

    private lateinit var server:
        MockWebServer

    private lateinit var repository:
        AuthRepository

    @Before
    fun setUp() {
        server =
            MockWebServer().apply {
                start()
            }

        val tokenProvider =
            InMemoryAccessTokenProvider()
                .apply {
                    updateToken(
                        "profile-token",
                    )
                }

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
    fun updateProfileSendsPatchAndReturnsUser() =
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
                          "id": "${UUID.randomUUID()}",
                          "email": "guardian@test.com",
                          "name": "수정된 보호자",
                          "phone": "010-1234-5678",
                          "birth_date": "1990-01-01",
                          "gender": "FEMALE",
                          "address": "서울시 강남구",
                          "role": "GUARDIAN",
                          "is_active": true,
                          "is_verified": true,
                          "created_at": "2026-08-04T00:00:00",
                          "updated_at": "2026-08-04T01:00:00",
                          "last_login_at": null
                        }
                        """.trimIndent(),
                    ),
            )

            val user =
                repository.updateProfile(
                    name =
                        "수정된 보호자",
                    phone =
                        "010-1234-5678",
                    birthDate =
                        "1990-01-01",
                    gender =
                        "FEMALE",
                    address =
                        "서울시 강남구",
                )

            assertEquals(
                "수정된 보호자",
                user.name,
            )

            val request =
                server.takeRequest()

            assertEquals(
                "PATCH",
                request.method,
            )

            assertEquals(
                "/api/auth/me",
                request.path,
            )

            assertEquals(
                "Bearer profile-token",
                request.getHeader(
                    "Authorization",
                ),
            )

            val body =
                request.body.readUtf8()

            assertTrue(
                body.contains(
                    "\"name\":\"수정된 보호자\"",
                ),
            )

            assertTrue(
                body.contains(
                    "\"birth_date\":\"1990-01-01\"",
                ),
            )
        }
}