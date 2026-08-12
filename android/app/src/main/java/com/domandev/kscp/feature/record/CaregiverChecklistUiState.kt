package com.domandev.kscp.feature.record

import java.time.LocalDate

data class CaregiverChecklistItem(
    val id: String,
    val time: String?,
    val label: String,
    val description: String?,
    val reason: String?,
    val category: String?,
    val priority: String?,
    val required: Boolean,
)

data class CaregiverChecklistPatient(
    val assignmentId: String,
    val patientId: String,
    val patientName: String,

    val birthDate:
        String? =
        null,

    val assignmentStatus:
        String,

    val completionRequestedAt:
        String? = null,

    val reportRevisionId:
        String,

    val items:
        List<CaregiverChecklistItem>,
) {
    val isCompletionLocked:
        Boolean
        get() =
            completionRequestedAt !=
                null

    val canEdit:
        Boolean
        get() =
            assignmentStatus ==
                "ACTIVE" &&
                !isCompletionLocked

    val patientSelectionLabel:
        String
        get() {
            val normalizedBirthDate =
                birthDate
                    ?.trim()
                    ?.takeIf {
                        it.isNotBlank()
                    }

            return if (
                normalizedBirthDate ==
                null
            ) {
                patientName
            } else {
                "$patientName ($normalizedBirthDate)"
            }
        }
}

data class CaregiverChecklistUiState(
    val careDate:
        LocalDate,

    val patients:
        List<
            CaregiverChecklistPatient
        > =
        emptyList(),

    val selectedAssignmentId:
        String? =
        null,

    val checkedItemIds:
        Set<String> =
        emptySet(),

    val savedCheckedItemIds:
        Set<String> =
        emptySet(),

    val missingScheduleCount:
        Int =
        0,

    val isLoading:
        Boolean =
        false,

    val hasLoaded:
        Boolean =
        false,

    val isChecklistLoading:
        Boolean =
        false,

    val isSaving:
        Boolean =
        false,

    val errorMessage:
        String? =
        null,

    val saveMessage:
        String? =
        null,

    val saveErrorMessage:
        String? =
        null,
) {
    val selectedPatient:
        CaregiverChecklistPatient?
        get() =
            patients.firstOrNull {
                it.assignmentId ==
                    selectedAssignmentId
            }

    val completedCount:
        Int
        get() =
            selectedPatient
                ?.items
                ?.count {
                    checkedItemIds
                        .contains(
                            it.id,
                        )
                }
                ?: 0

    val itemCount:
        Int
        get() =
            selectedPatient
                ?.items
                ?.size
                ?: 0

    val completionRate:
        Int
        get() =
            if (itemCount == 0) {
                0
            } else {
                (
                    completedCount *
                        100f /
                        itemCount
                    )
                    .toInt()
            }

    val hasUnsavedChanges:
        Boolean
        get() =
            checkedItemIds !=
                savedCheckedItemIds
}