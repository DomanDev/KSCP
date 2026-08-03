package com.domandev.kscp

import com.domandev.kscp.core.network.InMemoryAccessTokenProvider
import com.domandev.kscp.core.network.NetworkFactory
import com.domandev.kscp.data.repository.AndroidUserRole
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

class AuthRepositoryRegisterTest {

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
    fun registerSendsCaregiverRoleAndUserData() =
        runBlocking {
            server.enqueue(
                MockResponse()
                    .setResponseCode(201)
                    .setHeader(
                        "Content-Type",
                        "application/json",
                    )
                    .setBody(
                        """
                        {
                          "id": "${UUID.randomUUID()}",
                          "email": "caregiver@example.com",
                          "name": "테스트 간병인",
                          "phone": null,
                          "birth_date": null,
                          "gender": null,
                          "address": null,
                          "role": "CAREGIVER",
                          "is_active": true,
                          "is_verified": false,
                          "created_at": "2026-08-04T00:00:00",
                          "updated_at": "2026-08-04T00:00:00",
                          "last_login_at": null
                        }
                        """.trimIndent(),
                    ),
            )

            val user =
                repository.register(
                    name =
                        "테스트 간병인",
                    email =
                        "caregiver@example.com",
                    password =
                        "test1234",
                    role =
                        AndroidUserRole
                            .CAREGIVER,
                )

            assertEquals(
                "CAREGIVER",
                user.role,
            )

            val request =
                server.takeRequest()

            assertEquals(
                "/api/auth/register",
                request.path,
            )

            val body =
                request.body.readUtf8()

            assertTrue(
                body.contains(
                    "\"name\":\"테스트 간병인\"",
                ),
            )

            assertTrue(
                body.contains(
                    "\"role\":\"CAREGIVER\"",
                ),
            )
        }
}