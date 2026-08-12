package com.domandev.kscp.feature.record

import com.domandev.kscp.data.repository.CaregiverAssignedSchedule
import com.domandev.kscp.data.repository.CaregiverScheduleTask
import java.time.DayOfWeek
import java.time.LocalDate
import java.util.Locale

private val dayOffKeywords =
    listOf(
        "휴무",
        "휴일",
        "근무없음",
        "일정없음",
        "dayoff",
        "offday",
    )

internal fun buildCaregiverChecklistPatients(
    schedules:
        List<CaregiverAssignedSchedule>,
    careDate: LocalDate,
): List<CaregiverChecklistPatient> {
    return schedules
        .map {
            row ->

            CaregiverChecklistPatient(
                assignmentId =
                    row.assignment.id,
                patientId =
                    row.assignment.patientId,
                patientName =
                    row.assignment.patientName,
                assignmentStatus =
                    row.assignment.status,
                completionRequestedAt =
                    row.assignment
                        .caregiverCompletionRequestedAt,
                reportRevisionId =
                    row.schedule
                        .reportRevisionId,
                items =
                    row.buildItemsForDate(
                        careDate,
                    ),
            )
        }
        .sortedWith(
            compareByDescending<
                CaregiverChecklistPatient
            > {
                it.assignmentStatus ==
                    "ACTIVE"
            }.thenBy {
                it.patientName
            },
        )
}

private fun CaregiverAssignedSchedule
    .buildItemsForDate(
        careDate: LocalDate,
    ): List<CaregiverChecklistItem> {
    val startDate =
        schedule.startDate
            .toLocalDateOrNull()
            ?: return emptyList()

    val endDate =
        schedule.endDate
            .toLocalDateOrNull()
            ?: return emptyList()

    if (
        careDate.isBefore(
            startDate,
        ) ||
        careDate.isAfter(
            endDate,
        )
    ) {
        return emptyList()
    }

    val scheduleDay =
        schedule.days
            .firstOrNull {
                normalizeDay(
                    it.day,
                ) ==
                    careDate.dayOfWeek
            }
            ?: return emptyList()

    return scheduleDay.tasks
        .filter {
            it.isChecklistTask()
        }
        .mapIndexed {
                index,
                task,
            ->

            task.toChecklistItem(
                assignmentId =
                    assignment.id,
                index =
                    index,
            )
        }
}

private fun CaregiverScheduleTask
    .toChecklistItem(
        assignmentId: String,
        index: Int,
    ): CaregiverChecklistItem {
    val normalizedTime =
        time
            .trim()
            .takeIf {
                it.isNotBlank() &&
                    it != "시간 미정"
            }

    val itemLabel =
        title
            .trim()
            .takeIf {
                it.isNotBlank()
            }
            ?: category
                .trim()
                .takeIf {
                    it.isNotBlank()
                }
            ?: "케어 항목"

    val itemId =
        listOf(
            assignmentId,
            normalizedTime
                ?: "unknown-time",
            itemLabel,
            index.toString(),
        ).joinToString("-")

    return CaregiverChecklistItem(
        id = itemId,
        time =
            normalizedTime,
        label =
            itemLabel,
        description =
            detail
                .trim()
                .takeIf {
                    it.isNotBlank()
                },
        reason =
            reason
                .trim()
                .takeIf {
                    it.isNotBlank()
                },
        category =
            category
                .trim()
                .takeIf {
                    it.isNotBlank()
                },
        priority =
            priority
                .trim()
                .takeIf {
                    it.isNotBlank()
                },
        required =
            priority
                .trim()
                .equals(
                    other =
                        "필수",
                    ignoreCase =
                        true,
                ),
    )
}

private fun CaregiverScheduleTask
    .isChecklistTask():
    Boolean {
    val normalizedText =
        listOf(
            title,
            category,
            detail,
        )
            .joinToString(" ")
            .replace(
                Regex("""\s+"""),
                "",
            )
            .lowercase(
                Locale.ROOT,
            )

    return dayOffKeywords.none {
        keyword ->

        normalizedText.contains(
            keyword,
        )
    }
}

private fun normalizeDay(
    value: String,
): DayOfWeek? {
    val normalized =
        value
            .trim()
            .lowercase(
                Locale.ROOT,
            )
            .replace(
                Regex("""\s+"""),
                "",
            )

    return when (normalized) {
        "월",
        "월요일",
        "mon",
        "monday",
        -> DayOfWeek.MONDAY

        "화",
        "화요일",
        "tue",
        "tuesday",
        -> DayOfWeek.TUESDAY

        "수",
        "수요일",
        "wed",
        "wednesday",
        -> DayOfWeek.WEDNESDAY

        "목",
        "목요일",
        "thu",
        "thursday",
        -> DayOfWeek.THURSDAY

        "금",
        "금요일",
        "fri",
        "friday",
        -> DayOfWeek.FRIDAY

        "토",
        "토요일",
        "sat",
        "saturday",
        -> DayOfWeek.SATURDAY

        "일",
        "일요일",
        "sun",
        "sunday",
        -> DayOfWeek.SUNDAY

        else -> null
    }
}

private fun String.toLocalDateOrNull():
    LocalDate? {
    return try {
        LocalDate.parse(this)
    } catch (
        _: Exception
    ) {
        null
    }
}