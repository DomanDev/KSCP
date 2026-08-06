package com.domandev.kscp

import com.domandev.kscp.data.repository.CaregiverAssignedSchedule
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentSchedule
import com.domandev.kscp.data.repository.CaregiverScheduleDay
import com.domandev.kscp.data.repository.CaregiverScheduleTask
import com.domandev.kscp.feature.record.buildCaregiverChecklistPatients
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CaregiverChecklistMapperTest {

    @Test
    fun todayTasksAreConvertedWithWebCompatibleIds() {
        val row =
            createScheduleRow()

        val patients =
            buildCaregiverChecklistPatients(
                schedules =
                    listOf(row),
                careDate =
                    LocalDate.of(
                        2026,
                        8,
                        3,
                    ),
            )

        val patient =
            patients.single()

        assertEquals(
            2,
            patient.items.size,
        )

        assertEquals(
            "assignment-1-08:00 - 08:30-기상 및 아침 준비-0",
            patient.items[0].id,
        )

        assertEquals(
            "assignment-1-08:30 - 09:00-아침 식사 및 복약 보조-1",
            patient.items[1].id,
        )

        assertTrue(
            patient.items[1]
                .required,
        )
    }

    @Test
    fun dayOffTaskIsExcluded() {
        val patients =
            buildCaregiverChecklistPatients(
                schedules =
                    listOf(
                        createScheduleRow(),
                    ),
                careDate =
                    LocalDate.of(
                        2026,
                        8,
                        3,
                    ),
            )

        assertFalse(
            patients.single()
                .items
                .any {
                    it.label == "휴무"
                },
        )
    }

    private fun createScheduleRow():
        CaregiverAssignedSchedule {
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
                    "MALE",
                guardianName =
                    "테스트 보호자",
                hourlyRate =
                    "20000",
                startDate =
                    "2026-08-01",
                endDate =
                    "2026-08-31",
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
                    "2026-08-01",
                endDate =
                    "2026-08-31",
                approvedAt =
                    "2026-08-01T10:00:00Z",
                days =
                    listOf(
                        CaregiverScheduleDay(
                            day =
                                "월요일",
                            tasks =
                                listOf(
                                    CaregiverScheduleTask(
                                        time =
                                            "08:00 - 08:30",
                                        category =
                                            "일상 생활 보조",
                                        title =
                                            "기상 및 아침 준비",
                                        detail =
                                            "기상 상태를 확인합니다.",
                                        reason =
                                            "안전한 하루 시작",
                                        priority =
                                            "보통",
                                    ),
                                    CaregiverScheduleTask(
                                        time =
                                            "08:30 - 09:00",
                                        category =
                                            "식사 및 복약 보조",
                                        title =
                                            "아침 식사 및 복약 보조",
                                        detail =
                                            "식사와 복약 여부를 확인합니다.",
                                        reason =
                                            "건강 관리",
                                        priority =
                                            "필수",
                                    ),
                                    CaregiverScheduleTask(
                                        time =
                                            "시간 미정",
                                        category =
                                            "휴무",
                                        title =
                                            "휴무",
                                        detail =
                                            "",
                                        reason =
                                            "",
                                        priority =
                                            "",
                                    ),
                                ),
                        ),
                    ),
            )

        return CaregiverAssignedSchedule(
            assignment =
                assignment,
            schedule =
                schedule,
        )
    }
}