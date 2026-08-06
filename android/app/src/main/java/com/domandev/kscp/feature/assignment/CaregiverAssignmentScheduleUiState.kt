package com.domandev.kscp.feature.assignment

import com.domandev.kscp.data.repository.CaregiverAssignmentSchedule

data class CaregiverAssignmentScheduleUiState(
    val schedule:
        CaregiverAssignmentSchedule? = null,

    val isLoading: Boolean = false,

    val errorMessage: String? = null,
)