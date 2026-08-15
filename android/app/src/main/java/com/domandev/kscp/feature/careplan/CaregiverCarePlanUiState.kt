package com.domandev.kscp.feature.careplan

import com.domandev.kscp.data.repository.CaregiverAssignedSchedule

data class CaregiverCarePlanUiState(
    val rows:
        List<CaregiverAssignedSchedule> =
        emptyList(),

    val selectedPatientId:
        String? =
        null,

    val assignedPatientCount:
        Int =
        0,

    val missingScheduleCount:
        Int =
        0,

    val isLoading:
        Boolean =
        false,

    val hasLoaded:
        Boolean =
        false,

    val errorMessage:
        String? =
        null,
) {
    val selectedRow:
        CaregiverAssignedSchedule?
        get() =
            selectedPatientId
                ?.let {
                    patientId ->

                    rows.firstOrNull {
                        it.assignment.patientId ==
                            patientId
                    }
                }
}