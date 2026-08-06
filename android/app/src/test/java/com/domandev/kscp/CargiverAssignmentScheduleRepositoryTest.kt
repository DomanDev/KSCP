package com.domandev.kscp

import com.domandev.kscp.core.network.InMemoryAccessTokenProvider
import com.domandev.kscp.core.network.NetworkFactory
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test

class CaregiverAssignmentScheduleRepositoryTest {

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
                        "schedule-token",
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
    fun getAssignmentScheduleMapsWeeklyTasks() =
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
                        {
                          "assignment_id": "$assignmentId",
                          "patient_id": "22222222-2222-2222-2222-222222222222",
                          "patient_name": "테스트 환자",
                          "report_revision_id": "33333333-3333-3333-3333-333333333333",
                          "assignment_status": "REQUESTED",
                          "start_date": "2026-08-01",
                          "end_date": "2026-08-31",
                          "result": {
                            "format": "weekly",
                            "weeklySchedule": [
                              {
                                "day": "월요일",
                                "tasks": [
                                  {
                                    "time": "09:00",
                                    "category": "복약",
                                    "title": "아침 복약 확인",
                                    "detail": "식사 후 약을 복용하도록 돕습니다.",
                                    "reason": "정해진 복약 시간 유지",
                                    "priority": "HIGH"
                                  }
                                ]
                              }
                            ]
                          },
                          "approved_at": "2026-08-01T08:00:00+09:00"
                        }
                        """.trimIndent(),
                    ),
            )

            val schedule =
                repository
                    .getAssignmentSchedule(
                        assignmentId,
                    )

            assertEquals(
                "테스트 환자",
                schedule.patientName,
            )

            assertEquals(
                1,
                schedule.days.size,
            )

            assertEquals(
                "월요일",
                schedule.days.first().day,
            )

            assertEquals(
                "아침 복약 확인",
                schedule
                    .days
                    .first()
                    .tasks
                    .first()
                    .title,
            )

            val request =
                server.takeRequest()

            assertEquals(
                "GET",
                request.method,
            )

            assertEquals(
                "/api/caregivers/assignments/$assignmentId/schedule",
                request.path,
            )

            assertEquals(
                "Bearer schedule-token",
                request.getHeader(
                    "Authorization",
                ),
            )
        }
}