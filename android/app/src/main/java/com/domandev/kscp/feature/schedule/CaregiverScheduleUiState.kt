package com.domandev.kscp.feature.schedule

import java.time.LocalDate
import java.time.LocalTime

data class CaregiverScheduleEvent(
    val id: String,
    val assignmentId: String,
    val patientId: String,
    val patientName: String,
    val date: LocalDate,
    val startTime: LocalTime,
    val endTime: LocalTime?,
    val title: String,
    val detail: String?,
    val reason: String?,
    val category: String?,
    val priority: String?,
)

data class CaregiverScheduleDateSection(
    val date: LocalDate,
    val events:
        List<CaregiverScheduleEvent>,
)

data class CaregiverScheduleUiState(
    val weekStart:
        LocalDate =
        startOfWeek(
            LocalDate.now(),
        ),
    val days:
        List<
            CaregiverScheduleDateSection
        > =
        emptyList(),
    val assignedPatientCount: Int = 0,
    val missingScheduleCount: Int = 0,
    val isLoading: Boolean = false,
    val hasLoaded: Boolean = false,
    val errorMessage: String? = null,
    val selectedEvent:
        CaregiverScheduleEvent? =
        null,
)