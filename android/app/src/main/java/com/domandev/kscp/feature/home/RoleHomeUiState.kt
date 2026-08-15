package com.domandev.kscp.feature.home

import com.domandev.kscp.data.repository.GuardianCaregiverAssignment

data class GuardianHomePatientSummary(
    val id:
        String,

    val name:
        String,

    val age:
        String,

    val gender:
        String,

    val diagnosis:
        String,

    val careStatus:
        String,

    val status:
        String,

    val currentAssignment:
        GuardianCaregiverAssignment? =
        null,

    val pendingRequestCount:
        Int = 0,
)

data class GuardianHomeUiState(
    val registeredPatientCount:
        Int = 0,

    val inProgressCareCount:
        Int = 0,

    val pendingAssignmentCount:
        Int = 0,

    val estimatedBillingAmount:
        Long = 0L,

    val unresolvedBillingCount:
        Int = 0,

    val hasBillingLoaded:
        Boolean = false,

    val patientSummaries:
        List<GuardianHomePatientSummary> =
        emptyList(),

    val isLoading:
        Boolean = false,

    val hasLoaded:
        Boolean = false,

    val warningMessage:
        String? = null,

    val errorMessage:
        String? = null,
)

data class CaregiverHomeChecklistPatientSummary(
    val assignmentId:
        String,

    val patientName:
        String,

    val completedCount:
        Int,

    val totalCount:
        Int,

    val loadFailed:
        Boolean = false,
) {
    val remainingCount:
        Int
        get() =
            (
                totalCount -
                    completedCount
                )
                .coerceAtLeast(
                    0,
                )

    val completionRate:
        Int
        get() =
            if (
                totalCount ==
                0
            ) {
                0
            } else {
                (
                    completedCount *
                        100f /
                        totalCount
                    )
                    .toInt()
            }
}

data class CaregiverHomeUiState(
    val assignedPatientCount:
        Int = 0,

    val pendingRequestCount:
        Int = 0,

    val todayTaskCount:
        Int = 0,

    val todayPatientCount:
        Int = 0,

    val checklistCompletedCount:
        Int = 0,

    val checklistTotalCount:
        Int = 0,

    val todayChecklistPatients:
        List<
            CaregiverHomeChecklistPatientSummary
        > =
        emptyList(),

    val weeklyPlannedHours:
        Double = 0.0,

    val isLoading:
        Boolean = false,

    val hasLoaded:
        Boolean = false,

    val warningMessage:
        String? = null,

    val errorMessage:
        String? = null,
) {
    val checklistCompletionRate:
        Int
        get() =
            if (
                checklistTotalCount ==
                0
            ) {
                0
            } else {
                (
                    checklistCompletedCount *
                        100f /
                        checklistTotalCount
                    )
                    .toInt()
            }
}