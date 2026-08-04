package com.domandev.kscp

import com.domandev.kscp.core.network.InMemoryAccessTokenProvider
import com.domandev.kscp.core.network.NetworkFactory
import com.domandev.kscp.data.repository.CaregiverRepository
import java.util.UUID
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class CaregiverAvailabilityRepositoryTest {

    private lateinit var server:
        MockWebServer

    private lateinit var repository:
        CaregiverRepository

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
                        "availability-token",
                    )
                }

        val caregiverApi =
            NetworkFactory
                .createCaregiverApi(
                    baseUrl =
                        server.url("/")
                            .toString(),
                    tokenProvider =
                        tokenProvider,
                    enableLogging = false,
                )

        repository =
            CaregiverRepository(
                caregiverApi,
            )
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun updateAvailabilitySendsWeekdayHours() =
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
                          "user_id": "${UUID.randomUUID()}",
                          "name": "테스트 간병인",
                          "phone": "010-0000-0000",
                          "gender": "FEMALE",
                          "birth_date": "1990-01-01",
                          "experience_years": 5,
                          "introduction": "안전한 돌봄을 제공합니다.",
                          "services": ["신체", "복약"],
                          "service_regions": ["서울"],
                          "languages": ["한국어"],
                          "certifications": ["요양보호사"],
                          "preferred_work_types": ["방문형"],
                          "availability": {
                            "월": [9, 10],
                            "토": [13]
                          },
                          "base_hourly_rate": "18000.00",
                          "rating": "4.80",
                          "review_count": 12,
                          "status": "ACTIVE",
                          "profile": {},
                          "created_at": "2026-08-04T00:00:00",
                          "updated_at": "2026-08-04T01:00:00"
                        }
                        """.trimIndent(),
                    ),
            )

            val profile =
                repository
                    .updateAvailability(
                        mapOf(
                            "월" to
                                listOf(
                                    10,
                                    9,
                                    10,
                                ),
                            "토" to
                                listOf(13),
                        ),
                    )

            assertEquals(
                listOf(9, 10),
                profile.availability["월"],
            )

            assertEquals(
                listOf(13),
                profile.availability["토"],
            )

            val request =
                server.takeRequest()

            assertEquals(
                "PATCH",
                request.method,
            )

            assertEquals(
                "/api/caregivers/me",
                request.path,
            )

            assertEquals(
                "Bearer availability-token",
                request.getHeader(
                    "Authorization",
                ),
            )

            val requestBody =
                request.body.readUtf8()

            assertTrue(
                requestBody.contains(
                    "\"월\":[9,10]",
                ),
            )

            assertTrue(
                requestBody.contains(
                    "\"토\":[13]",
                ),
            )
        }
}