package com.domandev.kscp.feature.schedule

import com.domandev.kscp.data.repository.CaregiverAssignedSchedule
import com.domandev.kscp.data.repository.CaregiverScheduleTask
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.util.Locale

private val taskTimeRegex =
    Regex(
        """(\d{1,2}):(\d{2})""",
    )

private val dayOffKeywords =
    listOf(
        "휴무",
        "휴일",
        "근무없음",
        "일정없음",
        "dayoff",
        "offday",
    )

internal fun startOfWeek(
    date: LocalDate,
): LocalDate {
    return date.minusDays(
        (
            date.dayOfWeek.value -
                DayOfWeek.MONDAY.value
        ).toLong(),
    )
}

internal fun buildCaregiverWeekSections(
    schedules:
        List<CaregiverAssignedSchedule>,
    requestedWeekStart: LocalDate,
): List<CaregiverScheduleDateSection> {
    val weekStart =
        startOfWeek(
            requestedWeekStart,
        )

    return (0L..6L).map {
            dayOffset ->

        val date =
            weekStart.plusDays(
                dayOffset,
            )

        val events =
            schedules
                .flatMap {
                    scheduleRow ->

                    scheduleRow
                        .toEventsForDate(
                            date,
                        )
                }
                .sortedWith(
                    compareBy<
                        CaregiverScheduleEvent
                    > {
                        it.startTime
                    }.thenBy {
                        it.patientName
                    }.thenBy {
                        it.title
                    },
                )

        CaregiverScheduleDateSection(
            date = date,
            events = events,
        )
    }
}

private fun CaregiverAssignedSchedule
    .toEventsForDate(
        date: LocalDate,
    ): List<CaregiverScheduleEvent> {
    val scheduleStartDate =
        schedule.startDate
            .toLocalDateOrNull()
            ?: return emptyList()

    val scheduleEndDate =
        schedule.endDate
            .toLocalDateOrNull()
            ?: return emptyList()

    if (
        date.isBefore(
            scheduleStartDate,
        ) ||
        date.isAfter(
            scheduleEndDate,
        )
    ) {
        return emptyList()
    }

    val scheduleDay =
        schedule.days
            .firstOrNull {
                normalizeDayOfWeek(
                    it.day,
                ) == date.dayOfWeek
            }
            ?: return emptyList()

    return scheduleDay.tasks
        .mapIndexedNotNull {
                index,
                task,
            ->

            task.toCalendarEvent(
                row = this,
                date = date,
                index = index,
            )
        }
}

private fun CaregiverScheduleTask
    .toCalendarEvent(
        row: CaregiverAssignedSchedule,
        date: LocalDate,
        index: Int,
    ): CaregiverScheduleEvent? {
    if (isDayOffTask()) {
        return null
    }

    val parsedTimes =
        parseTaskTimes(
            time,
        )

    val startTime =
        parsedTimes.first
            ?: return null

    return CaregiverScheduleEvent(
        id =
            listOf(
                row.assignment.id,
                date.toString(),
                startTime.toString(),
                index.toString(),
            ).joinToString("-"),
        assignmentId =
            row.assignment.id,
        patientId =
            row.assignment.patientId,
        patientName =
            row.schedule.patientName
                .trim()
                .takeIf {
                    it.isNotBlank()
                }
                ?: row.assignment
                    .patientName,
        date = date,
        startTime = startTime,
        endTime = parsedTimes.second,
        title =
            title
                .trim()
                .takeIf {
                    it.isNotBlank()
                }
                ?: "케어 항목",
        detail =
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
    )
}

private fun CaregiverScheduleTask
    .isDayOffTask(): Boolean {
    val normalizedText =
        listOf(
            time,
            title,
            category,
            detail,
            reason,
        )
            .joinToString(" ")
            .lowercase(
                Locale.ROOT,
            )
            .replace(
                Regex("""\s+"""),
                "",
            )

    return dayOffKeywords.any {
        keyword ->

        normalizedText.contains(
            keyword,
        )
    }
}

private fun parseTaskTimes(
    value: String,
): Pair<LocalTime?, LocalTime?> {
    val times =
        taskTimeRegex
            .findAll(value)
            .mapNotNull {
                match ->

                val hour =
                    match.groupValues[1]
                        .toIntOrNull()

                val minute =
                    match.groupValues[2]
                        .toIntOrNull()

                if (
                    hour == null ||
                    minute == null ||
                    hour !in 0..23 ||
                    minute !in 0..59
                ) {
                    null
                } else {
                    LocalTime.of(
                        hour,
                        minute,
                    )
                }
            }
            .toList()

    return Pair(
        times.getOrNull(0),
        times.getOrNull(1),
    )
}

private fun normalizeDayOfWeek(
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

    return when {
        normalized.contains(
            "월요일",
        ) ||
            normalized.contains(
                "monday",
            ) ->
            DayOfWeek.MONDAY

        normalized.contains(
            "화요일",
        ) ||
            normalized.contains(
                "tuesday",
            ) ->
            DayOfWeek.TUESDAY

        normalized.contains(
            "수요일",
        ) ||
            normalized.contains(
                "wednesday",
            ) ->
            DayOfWeek.WEDNESDAY

        normalized.contains(
            "목요일",
        ) ||
            normalized.contains(
                "thursday",
            ) ->
            DayOfWeek.THURSDAY

        normalized.contains(
            "금요일",
        ) ||
            normalized.contains(
                "friday",
            ) ->
            DayOfWeek.FRIDAY

        normalized.contains(
            "토요일",
        ) ||
            normalized.contains(
                "saturday",
            ) ->
            DayOfWeek.SATURDAY

        normalized.contains(
            "일요일",
        ) ||
            normalized.contains(
                "sunday",
            ) ->
            DayOfWeek.SUNDAY

        else ->
            when (normalized) {
                "월",
                "mon",
                -> DayOfWeek.MONDAY

                "화",
                "tue",
                -> DayOfWeek.TUESDAY

                "수",
                "wed",
                -> DayOfWeek.WEDNESDAY

                "목",
                "thu",
                -> DayOfWeek.THURSDAY

                "금",
                "fri",
                -> DayOfWeek.FRIDAY

                "토",
                "sat",
                -> DayOfWeek.SATURDAY

                "일",
                "sun",
                -> DayOfWeek.SUNDAY

                else -> null
            }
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