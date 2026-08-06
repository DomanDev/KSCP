package com.domandev.kscp

import com.domandev.kscp.data.repository.CaregiverAssignedSchedule
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentSchedule
import com.domandev.kscp.data.repository.CaregiverScheduleDay
import com.domandev.kscp.data.repository.CaregiverScheduleTask
import com.domandev.kscp.feature.schedule.buildCaregiverWeekSections
import java.time.LocalDate
import java.time.LocalTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CaregiverScheduleMapperTest {

    @Test
    fun assignmentPeriodAndWeekdayAreApplied() {
        val scheduleRow =
            createScheduleRow(
                startDate =
                    "2026-08-04",
                endDate =
                    "2026-08-09",
                days =
                    listOf(
                        CaregiverScheduleDay(
                            day = "월요일",
                            tasks =
                                listOf(
                                    createTask(
                                        time =
                                            "09:00 - 10:00",
                                        title =
                                            "월요일 일정",
                                    ),
                                ),
                        ),
                        CaregiverScheduleDay(
                            day = "tue",
                            tasks =
                                listOf(
                                    createTask(
                                        time =
                                            "08:30 - 09:30",
                                        title =
                                            "화요일 일정",
                                    ),
                                ),
                        ),
                    ),
            )

        val sections =
            buildCaregiverWeekSections(
                schedules =
                    listOf(
                        scheduleRow,
                    ),
                requestedWeekStart =
                    LocalDate.of(
                        2026,
                        8,
                        3,
                    ),
            )

        assertEquals(
            7,
            sections.size,
        )

        assertTrue(
            sections[0]
                .events
                .isEmpty(),
        )

        assertEquals(
            1,
            sections[1]
                .events
                .size,
        )

        assertEquals(
            "화요일 일정",
            sections[1]
                .events
                .single()
                .title,
        )

        assertEquals(
            LocalTime.of(
                8,
                30,
            ),
            sections[1]
                .events
                .single()
                .startTime,
        )
    }

    @Test
    fun dayOffAndInvalidTimeAreExcludedAndEventsAreSorted() {
        val scheduleRow =
            createScheduleRow(
                startDate =
                    "2026-08-01",
                endDate =
                    "2026-08-31",
                days =
                    listOf(
                        CaregiverScheduleDay(
                            day = "월",
                            tasks =
                                listOf(
                                    createTask(
                                        time =
                                            "09:00",
                                        title =
                                            "휴무",
                                    ),
                                    createTask(
                                        time =
                                            "시간 미정",
                                        title =
                                            "시간 없는 일정",
                                    ),
                                    createTask(
                                        time =
                                            "14:00",
                                        title =
                                            "오후 일정",
                                    ),
                                    createTask(
                                        time =
                                            "08:00 - 09:00",
                                        title =
                                            "오전 일정",
                                    ),
                                ),
                        ),
                    ),
            )

        val mondayEvents =
            buildCaregiverWeekSections(
                schedules =
                    listOf(
                        scheduleRow,
                    ),
                requestedWeekStart =
                    LocalDate.of(
                        2026,
                        8,
                        3,
                    ),
            )
                .first()
                .events

        assertEquals(
            2,
            mondayEvents.size,
        )

        assertEquals(
            "오전 일정",
            mondayEvents[0]
                .title,
        )

        assertEquals(
            "오후 일정",
            mondayEvents[1]
                .title,
        )

        assertEquals(
            LocalTime.of(
                9,
                0,
            ),
            mondayEvents[0]
                .endTime,
        )
    }

    private fun createScheduleRow(
        startDate: String,
        endDate: String,
        days:
            List<CaregiverScheduleDay>,
    ): CaregiverAssignedSchedule {
        val assignment =
            CaregiverAssignment(
                id =
                    "assignment-1",
                patientId =
                    "patient-1",
                reportRevisionId =
                    "revision-1",
                guardianId =
                    "guardian-1",
                patientName =
                    "테스트 환자",
                patientGender =
                    null,
                guardianName =
                    "테스트 보호자",
                hourlyRate =
                    "18000",
                startDate =
                    startDate,
                endDate =
                    endDate,
                status =
                    CaregiverAssignment
                        .STATUS_ACTIVE,
                memo =
                    null,
                requestedAt =
                    "2026-08-01T09:00:00Z",
                approvedAt =
                    "2026-08-01T10:00:00Z",
                cancelledAt =
                    null,
            )

        val schedule =
            CaregiverAssignmentSchedule(
                assignmentId =
                    assignment.id,
                patientId =
                    assignment.patientId,
                patientName =
                    assignment.patientName,
                reportRevisionId =
                    "revision-1",
                assignmentStatus =
                    assignment.status,
                startDate =
                    startDate,
                endDate =
                    endDate,
                approvedAt =
                    "2026-08-01T10:00:00Z",
                days =
                    days,
            )

        return CaregiverAssignedSchedule(
            assignment =
                assignment,
            schedule =
                schedule,
        )
    }

    private fun createTask(
        time: String,
        title: String,
    ): CaregiverScheduleTask {
        return CaregiverScheduleTask(
            time = time,
            category = "일상 지원",
            title = title,
            detail = "상세 내용",
            reason = "수행 이유",
            priority = "보통",
        )
    }
}