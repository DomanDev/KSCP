package com.domandev.kscp

import com.domandev.kscp.core.network.InMemoryAccessTokenProvider
import com.domandev.kscp.core.network.NetworkFactory
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test

class CaregiverAssignmentRepositoryTest {

    private lateinit var server:
        MockWebServer

    private lateinit var repository:
        CaregiverAssignmentRepository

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
                        "assignment-token",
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
                    enableLogging =
                        false,
                )

        repository =
            CaregiverAssignmentRepository(
                caregiverApi =
                    caregiverApi,
            )
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun loadAndAcceptAssignment() =
        runBlocking {
            val assignmentId =
                "11111111-1111-1111-1111-111111111111"

            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setHeader(
                        "Content-Type",
                        "application/json",
                    )
                    .setBody(
                        """
                        [
                          ${assignmentJson(
                            assignmentId =
                                assignmentId,
                            status =
                                "REQUESTED",
                          )}
                        ]
                        """.trimIndent(),
                    ),
            )

            val assignments =
                repository
                    .getReceivedAssignments()

            assertEquals(
                1,
                assignments.size,
            )

            assertEquals(
                CaregiverAssignment
                    .STATUS_REQUESTED,
                assignments.first().status,
            )

            val listRequest =
                server.takeRequest()

            assertEquals(
                "/api/caregivers/assignments/received?limit=100",
                listRequest.path,
            )

            assertEquals(
                "Bearer assignment-token",
                listRequest.getHeader(
                    "Authorization",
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
                        assignmentJson(
                            assignmentId =
                                assignmentId,
                            status =
                                "ACCEPTED",
                        ),
                    ),
            )

            val accepted =
                repository
                    .acceptAssignment(
                        assignmentId,
                    )

            assertEquals(
                CaregiverAssignment
                    .STATUS_ACCEPTED,
                accepted.status,
            )

            val acceptRequest =
                server.takeRequest()

            assertEquals(
                "PATCH",
                acceptRequest.method,
            )

            assertEquals(
                "/api/caregivers/assignments/$assignmentId/accept",
                acceptRequest.path,
            )
        }

    private fun assignmentJson(
        assignmentId: String,
        status: String,
    ): String {
        return """
        {
          "id": "$assignmentId",
          "patient_id": "22222222-2222-2222-2222-222222222222",
          "report_revision_id": "33333333-3333-3333-3333-333333333333",
          "guardian_id": "44444444-4444-4444-4444-444444444444",
          "caregiver_id": "55555555-5555-5555-5555-555555555555",
          "patient_name": "테스트 환자",
          "patient_gender": "FEMALE",
          "guardian_name": "테스트 보호자",
          "caregiver_name": "테스트 간병인",
          "hourly_rate": "18000.00",
          "start_date": "2026-08-01",
          "end_date": "2026-08-31",
          "status": "$status",
          "memo": "복약 시간을 확인해 주세요.",
          "requested_by": "44444444-4444-4444-4444-444444444444",
          "approved_by": null,
          "cancelled_by": null,
          "requested_at": "2026-08-01T09:00:00+09:00",
          "approved_at": null,
          "cancelled_at": null,
          "created_at": "2026-08-01T09:00:00+09:00",
          "updated_at": "2026-08-01T09:00:00+09:00"
        }
        """.trimIndent()
    }
}