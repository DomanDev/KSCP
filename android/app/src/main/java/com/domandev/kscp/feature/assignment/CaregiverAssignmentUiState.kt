package com.domandev.kscp.feature.assignment

import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverCompletedCareHistory

enum class AssignmentFilter {
    ALL,
    REQUESTED,
    CONFIRMED,
    CLOSED,
}

enum class AssignmentAction {
    ACCEPT,
    REJECT,
    START,
    REQUEST_COMPLETION,
}

data class CaregiverAssignmentsUiState(
    val assignments:
        List<CaregiverAssignment> =
        emptyList(),

    val selectedAssignmentId:
        String? = null,

    val selectedFilter:
        AssignmentFilter =
        AssignmentFilter.ALL,

    val isLoading: Boolean = false,

    val processingAssignmentId:
        String? = null,

    val hasLoaded: Boolean = false,

    val errorMessage:
        String? = null,

    val successMessage:
        String? = null,

    val completedHistoryAssignmentId:
        String? = null,

    val completedHistory:
        CaregiverCompletedCareHistory? =
        null,

    val isCompletedHistoryLoading:
        Boolean = false,

    val completedHistoryErrorMessage:
        String? = null,
) {
    val selectedAssignment:
        CaregiverAssignment?
        get() =
            assignments.firstOrNull {
                it.id ==
                    selectedAssignmentId
            }

    val isCompletedHistoryDialogOpen:
        Boolean
        get() =
            completedHistoryAssignmentId !=
                null

    val visibleAssignments:
        List<CaregiverAssignment>
        get() =
            when (selectedFilter) {
                AssignmentFilter.ALL ->
                    assignments

                AssignmentFilter.REQUESTED ->
                    assignments.filter {
                        it.status ==
                            CaregiverAssignment
                                .STATUS_REQUESTED
                    }

                AssignmentFilter.CONFIRMED ->
                    assignments.filter {
                        it.status in
                            setOf(
                                CaregiverAssignment
                                    .STATUS_ACCEPTED,
                                CaregiverAssignment
                                    .STATUS_ACTIVE,
                            )
                    }

                AssignmentFilter.CLOSED ->
                    assignments.filter {
                        it.status in
                            setOf(
                                CaregiverAssignment
                                    .STATUS_REJECTED,
                                CaregiverAssignment
                                    .STATUS_CANCELLED,
                                CaregiverAssignment
                                    .STATUS_COMPLETED,
                            )
                    }
            }
}