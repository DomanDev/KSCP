package com.domandev.kscp.feature.guardianpatient

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.ui.graphics.Color
import com.domandev.kscp.data.repository.GuardianCaregiverAssignment
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.GuardianPatient
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.ui.components.CareOutlinedCard
import com.domandev.kscp.data.repository.GuardianSurveyRepository

@Composable
fun GuardianPatientsScreen(
    patientRepository:
        GuardianPatientRepository,
    surveyRepository:
        GuardianSurveyRepository,
    caregiverRepository:
        GuardianCaregiverRepository,
    onPatientDetail:
        (String) -> Unit,
    onCaregiverAction:
        () -> Unit,
    onCompletedCareHistory:
        (String) -> Unit,
    refreshKey:
        Int = 0,
    modifier:
        Modifier = Modifier,
) {
    val viewModel:
        GuardianPatientsViewModel =
        viewModel(
            factory =
                GuardianPatientsViewModel
                    .Factory(
                        patientRepository =
                            patientRepository,

                        surveyRepository =
                            surveyRepository,

                        caregiverRepository =
                            caregiverRepository,
                    ),
        )

    val uiState =
        viewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        refreshKey,
    ) {
        if (
            refreshKey >
            0
        ) {
            viewModel
                .loadPatients()
        }
    }

    GuardianPatientsContent(
        uiState =
            uiState,

        onRetry =
            viewModel::loadPatients,

        onPatientClick =
            onPatientDetail,

        onCreateClick =
            viewModel::openCreateDialog,

        onCaregiverAction =
            onCaregiverAction,

        onCompletedCareHistory =
            onCompletedCareHistory,

        modifier =
            modifier,
    )

    if (
        uiState.isCreateDialogOpen
    ) {
        GuardianPatientRegistrationDialog(
            form =
                uiState.createForm,

            currentStep =
                uiState.registrationStep,

            stepErrors =
                uiState.registrationErrors,

            isSaving =
                uiState.isCreating,

            errorMessage =
                uiState.createErrorMessage,

            isDraftLoading =
                uiState.isDraftLoading,

            isDraftSaving =
                uiState.isDraftSaving,

            isDraftDeleting =
                uiState.isDraftDeleting,

            hasDraft =
                uiState.hasRegistrationDraft,

            draftStatusMessage =
                uiState.draftStatusMessage,

            onFormChange =
                viewModel::
                    updateCreateForm,

            onPrevious =
                viewModel::
                    previousRegistrationStep,

            onNext =
                viewModel::
                    nextRegistrationStep,

            onSaveDraft =
                viewModel::
                    saveRegistrationDraft,

            onDeleteDraft =
                viewModel::
                    deleteRegistrationDraft,

            onDismiss =
                viewModel::
                    closeCreateDialog,
        )
    }

}

@Composable
private fun GuardianPatientsContent(
    uiState:
        GuardianPatientsUiState,
    onRetry: () -> Unit,
    onPatientClick:
        (String) -> Unit,
    onCreateClick: () -> Unit,
    onCaregiverAction:
        () -> Unit,
    onCompletedCareHistory:
        (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    when {
        uiState.isLoading &&
            !uiState.hasLoaded -> {

            Column(
                modifier =
                    modifier
                        .fillMaxSize(),
                horizontalAlignment =
                    Alignment.CenterHorizontally,
                verticalArrangement =
                    Arrangement.Center,
            ) {
                CircularProgressIndicator()

                Spacer(
                    modifier =
                        Modifier.height(
                            12.dp,
                        ),
                )

                Text(
                    text =
                        "환자 정보를 불러오는 중입니다.",
                )
            }
        }

        uiState.errorMessage != null &&
            uiState.patients.isEmpty() -> {

            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(24.dp),
                horizontalAlignment =
                    Alignment.CenterHorizontally,
                verticalArrangement =
                    Arrangement.Center,
            ) {
                Text(
                    text =
                        uiState.errorMessage,
                    color =
                        MaterialTheme
                            .colorScheme
                            .error,
                )

                Spacer(
                    modifier =
                        Modifier.height(
                            16.dp,
                        ),
                )

                OutlinedButton(
                    onClick = onRetry,
                ) {
                    Text("다시 시도")
                }
            }
        }

        uiState.patients.isEmpty() -> {
            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(24.dp),
                horizontalAlignment =
                    Alignment.CenterHorizontally,
                verticalArrangement =
                    Arrangement.Center,
            ) {
                Text(
                    text =
                        "등록된 환자가 없습니다.",
                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,
                    fontWeight =
                        FontWeight.SemiBold,
                )

                Spacer(
                    modifier =
                        Modifier.height(
                            8.dp,
                        ),
                )

                Text(
                    text =
                        "돌봄 서비스를 이용할 환자를 먼저 등록해 주세요.",
                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )

                Spacer(
                    modifier =
                        Modifier.height(
                            20.dp,
                        ),
                )

                Button(
                    onClick =
                        onCreateClick,
                ) {
                    Text("환자 등록")
                }
            }
        }

        else -> {
            LazyColumn(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(
                            horizontal = 16.dp,
                        ),
                verticalArrangement =
                    Arrangement.spacedBy(
                        12.dp,
                    ),
            ) {
                item {
                    Spacer(
                        modifier =
                            Modifier.height(
                                4.dp,
                            ),
                    )

                    Row(
                        modifier =
                            Modifier.fillMaxWidth(),
                        horizontalArrangement =
                            Arrangement.SpaceBetween,
                        verticalAlignment =
                            Alignment.CenterVertically,
                    ) {
                        Column(
                            modifier =
                                Modifier.weight(1f),
                        ) {
                            Text(
                                text =
                                    "등록 환자 ${uiState.patients.size}명",
                                style =
                                    MaterialTheme
                                        .typography
                                        .titleMedium,
                                fontWeight =
                                    FontWeight.Bold,
                            )

                            Text(
                                text =
                                    "환자를 선택하면 상세 정보를 확인할 수 있습니다.",
                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )
                        }

                        Button(
                            onClick =
                                onCreateClick,
                        ) {
                            Text("환자 등록")
                        }
                    }

                    uiState.successMessage
                        ?.let {
                            message ->

                            Spacer(
                                modifier =
                                    Modifier.height(
                                        8.dp,
                                    ),
                            )

                            Text(
                                text = message,
                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,
                            )
                        }

                    uiState
                        .assignmentWarningMessage
                        ?.let {
                            message ->

                            Spacer(
                                modifier =
                                    Modifier.height(
                                        8.dp,
                                    ),
                            )

                            Text(
                                text =
                                    message,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .tertiary,

                                style =
                                    MaterialTheme
                                        .typography
                                        .bodySmall,

                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }
                }

                items(
                    items =
                        uiState.patients,

                    key = {
                        it.id
                    },
                ) {
                    patient ->

                    val patientAssignments =
                        uiState.assignments
                            .filter {
                                assignment ->

                                assignment.patientId ==
                                    patient.id
                            }

                    val currentAssignment =
                        findCurrentGuardianAssignment(
                            assignments =
                                uiState.assignments,

                            patientId =
                                patient.id,
                        )

                    val careStatus =
                        resolveGuardianCareStatus(
                            assignments =
                                uiState.assignments,

                            patientId =
                                patient.id,

                            fallbackStatus =
                                patient.careStatus,
                        )

                    val latestCompletedAssignment =
                        patientAssignments
                            .filter {
                                assignment ->

                                assignment.status ==
                                    "COMPLETED"
                            }
                            .maxByOrNull {
                                assignment ->

                                assignment.completedAt
                                    ?: assignment.requestedAt
                            }

                    val pendingRequestCount =
                        patientAssignments
                            .count {
                                it.status ==
                                    "REQUESTED"
                            }

                    GuardianPatientCard(
                        patient =
                            patient,

                        careStatus =
                            careStatus,

                        currentAssignment =
                            currentAssignment,

                        completedAssignmentId =
                            latestCompletedAssignment
                                ?.id,

                        pendingRequestCount =
                            pendingRequestCount,

                        onDetailClick = {
                            onPatientClick(
                                patient.id,
                            )
                        },
                        onCaregiverAction =
                            onCaregiverAction,

                        onCompletedCareHistory =
                            onCompletedCareHistory,
                    )
                }

                item {
                    Spacer(
                        modifier =
                            Modifier.height(
                                20.dp,
                            ),
                    )
                }
            }
        }
    }
}

@Composable
private fun GuardianPatientCard(
    patient:
        GuardianPatient,
    careStatus:
        String,
    currentAssignment:
        GuardianCaregiverAssignment?,
    completedAssignmentId:
        String?,
    onCaregiverAction:
        () -> Unit,
    onCompletedCareHistory:
        (String) -> Unit,
    pendingRequestCount:
        Int,
    onDetailClick:
        () -> Unit,
) {
    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(18.dp),
        ) {
            Row(
                modifier =
                    Modifier.fillMaxWidth(),
                horizontalArrangement =
                    Arrangement.SpaceBetween,
                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                Column {
                    Text(
                        text =
                            patient.name,
                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,
                        fontWeight =
                            FontWeight.Bold,
                    )

                    Text(
                        text =
                            patient.relation
                                ?.takeIf {
                                    it.isNotBlank()
                                }
                                ?: "관계 정보 없음",
                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }

                GuardianPatientStatusBadge(
                    status =
                        careStatus,
                )
            }

            Spacer(
                modifier =
                    Modifier.height(
                        12.dp,
                    ),
            )

            GuardianCareProgress(
                status =
                    careStatus,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        14.dp,
                    ),
            )

            PatientAssignmentStatusSection(
                careStatus =
                    careStatus,

                assignment =
                    currentAssignment,

                completedAssignmentId =
                    completedAssignmentId,

                pendingRequestCount =
                    pendingRequestCount,

                onCaregiverAction =
                    onCaregiverAction,

                onCompletedCareHistory =
                    onCompletedCareHistory,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        14.dp,
                    ),
            )

            PatientSummaryRow(
                label = "생년월일",
                value =
                    patient.birthDate
                        ?: "미등록",
            )

            PatientSummaryRow(
                label =
                    "성별",

                value =
                    patient
                        .gender
                        .toGuardianPatientGenderLabel(),
            )

            PatientSummaryRow(
                label = "진단",
                value =
                    patient.diagnosis
                        ?: "미등록",
            )

            Spacer(
                modifier =
                    Modifier.height(
                        14.dp,
                    ),
            )

            Button(
                onClick =
                    onDetailClick,
                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text("상세 보기")
            }
        }
    }
}

@Composable
private fun PatientAssignmentStatusSection(
    careStatus:
        String,

    assignment:
        GuardianCaregiverAssignment?,

    completedAssignmentId:
        String?,

    pendingRequestCount:
        Int,

    onCaregiverAction:
        () -> Unit,

    onCompletedCareHistory:
        (String) -> Unit,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),

        color =
            Color.White,

        shape =
            RoundedCornerShape(
                14.dp,
            ),

        border =
            BorderStroke(
                width =
                    1.dp,

                color =
                    MaterialTheme
                        .colorScheme
                        .outlineVariant,
            ),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    12.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    6.dp,
                ),
        ) {
            Text(
                text =
                    "간병인 배정",

                style =
                    MaterialTheme
                        .typography
                        .labelMedium,

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,

                fontWeight =
                    FontWeight.SemiBold,
            )

            if (
                assignment !=
                null
            ) {
                Row(
                    modifier =
                        Modifier.fillMaxWidth(),

                    horizontalArrangement =
                        Arrangement.SpaceBetween,

                    verticalAlignment =
                        Alignment.CenterVertically,
                ) {
                    Column(
                        modifier =
                            Modifier.weight(
                                1f,
                            ),

                        verticalArrangement =
                            Arrangement.spacedBy(
                                3.dp,
                            ),
                    ) {
                        Text(
                            text =
                                assignment
                                    .caregiverName,

                            fontWeight =
                                FontWeight.Bold,
                        )

                        Text(
                            text =
                                "${assignment.startDate} ~ ${assignment.endDate}",

                            style =
                                MaterialTheme
                                    .typography
                                    .bodySmall,

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        )

                        if (
                            pendingRequestCount >
                            1
                        ) {
                            Text(
                                text =
                                    "현재 수락 대기 요청 ${pendingRequestCount}건",

                                style =
                                    MaterialTheme
                                        .typography
                                        .bodySmall,

                                color =
                                    Color(
                                        0xFFA16207,
                                    ),

                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }
                    }

                    Spacer(
                        modifier =
                            Modifier.width(
                                12.dp,
                            ),
                    )

                    PatientCareActionButton(
                        careStatus =
                            careStatus,

                        completedAssignmentId =
                            completedAssignmentId,

                        onCaregiverAction =
                            onCaregiverAction,

                        onCompletedCareHistory =
                            onCompletedCareHistory,
                    )
                }
            } else {
                Row(
                    modifier =
                        Modifier.fillMaxWidth(),

                    horizontalArrangement =
                        Arrangement.SpaceBetween,

                    verticalAlignment =
                        Alignment.CenterVertically,
                ) {
                    Text(
                        text =
                            if (
                                careStatus
                                    .trim()
                                    .uppercase() ==
                                "COMPLETED"
                            ) {
                                "완료된 돌봄 기록을 확인할 수 있습니다."
                            } else {
                                "현재 배정된 간병인이 없습니다."
                            },

                        modifier =
                            Modifier.weight(
                                1f,
                            ),

                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )

                    Spacer(
                        modifier =
                            Modifier.width(
                                12.dp,
                            ),
                    )

                    PatientCareActionButton(
                        careStatus =
                            careStatus,

                        completedAssignmentId =
                            completedAssignmentId,

                        onCaregiverAction =
                            onCaregiverAction,

                        onCompletedCareHistory =
                            onCompletedCareHistory,
                    )
                }
            }
        }
    }
}

@Composable
private fun PatientCareActionButton(
    careStatus:
        String,

    completedAssignmentId:
        String?,

    onCaregiverAction:
        () -> Unit,

    onCompletedCareHistory:
        (String) -> Unit,
) {
    val normalizedStatus =
        careStatus
            .trim()
            .uppercase()

    when (
        normalizedStatus
    ) {
        "COMPLETED",
        "DISCHARGED" -> {
            OutlinedButton(
                onClick = {
                    completedAssignmentId
                        ?.let {
                            assignmentId ->

                            onCompletedCareHistory(
                                assignmentId,
                            )
                        }
                },

                enabled =
                    completedAssignmentId !=
                        null,

                shape =
                    RoundedCornerShape(
                        12.dp,
                    ),
            ) {
                Text(
                    text =
                        "돌봄 기록",

                    fontWeight =
                        FontWeight.SemiBold,
                )
            }
        }

        "REQUESTED",
        "ACCEPTED",
        "ASSIGNED",
        "ACTIVE" -> {
            OutlinedButton(
                onClick =
                    onCaregiverAction,

                shape =
                    RoundedCornerShape(
                        12.dp,
                    ),
            ) {
                Text(
                    text =
                        "요청 현황",

                    fontWeight =
                        FontWeight.SemiBold,
                )
            }
        }

        else -> {
            Button(
                onClick =
                    onCaregiverAction,

                shape =
                    RoundedCornerShape(
                        12.dp,
                    ),
            ) {
                Text(
                    text =
                        "간병인 배정",

                    fontWeight =
                        FontWeight.SemiBold,
                )
            }
        }
    }
}

@Composable
private fun PatientSummaryRow(
    label: String,
    value: String,
) {
    Row(
        modifier =
            Modifier.fillMaxWidth(),
        horizontalArrangement =
            Arrangement.SpaceBetween,
    ) {
        Text(
            text = label,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Text(
            text = value,
            fontWeight =
                FontWeight.Medium,
        )
    }
}

private data class GuardianPatientStatusColors(
    val background:
        Color,

    val border:
        Color,

    val text:
        Color,
)

private fun String.toGuardianPatientStatusColors():
    GuardianPatientStatusColors {

    return when (
        trim()
            .uppercase()
    ) {
        "REQUESTED" ->
            GuardianPatientStatusColors(
                background =
                    Color(
                        0xFFFEFCE8,
                    ),

                border =
                    Color(
                        0xFFFEF08A,
                    ),

                text =
                    Color(
                        0xFFA16207,
                    ),
            )

        "ACCEPTED",
        "ASSIGNED" ->
            GuardianPatientStatusColors(
                background =
                    Color(
                        0xFFEFF6FF,
                    ),

                border =
                    Color(
                        0xFFBFDBFE,
                    ),

                text =
                    Color(
                        0xFF2563EB,
                    ),
            )

        "ACTIVE" ->
            GuardianPatientStatusColors(
                background =
                    Color(
                        0xFFECFDF5,
                    ),

                border =
                    Color(
                        0xFFA7F3D0,
                    ),

                text =
                    Color(
                        0xFF047857,
                    ),
            )

        "COMPLETED",
        "DISCHARGED" ->
            GuardianPatientStatusColors(
                background =
                    Color(
                        0xFFF0FDF4,
                    ),

                border =
                    Color(
                        0xFFBBF7D0,
                    ),

                text =
                    Color(
                        0xFF15803D,
                    ),
            )

        "REJECTED" ->
            GuardianPatientStatusColors(
                background =
                    Color(
                        0xFFFEF2F2,
                    ),

                border =
                    Color(
                        0xFFFECACA,
                    ),

                text =
                    Color(
                        0xFFDC2626,
                    ),
            )

        "CANCELLED",
        "REGISTERED" ->
            GuardianPatientStatusColors(
                background =
                    Color(
                        0xFFF8FAFC,
                    ),

                border =
                    Color(
                        0xFFE2E8F0,
                    ),

                text =
                    Color(
                        0xFF64748B,
                    ),
            )

        else ->
            GuardianPatientStatusColors(
                background =
                    Color(
                        0xFFF8FAFC,
                    ),

                border =
                    Color(
                        0xFFE2E8F0,
                    ),

                text =
                    Color(
                        0xFF64748B,
                    ),
            )
    }
}

@Composable
internal fun GuardianPatientStatusBadge(
    status:
        String,

    labelOverride:
        String? = null,
) {
    val normalizedStatus =
        status
            .trim()
            .uppercase()

    val colors =
        normalizedStatus
            .toGuardianPatientStatusColors()

    Surface(
        color =
            colors.background,

        contentColor =
            colors.text,

        shape =
            RoundedCornerShape(
                8.dp,
            ),

        border =
            BorderStroke(
                width =
                    1.dp,

                color =
                    colors.border,
            ),
    ) {
        Text(
            text =
                labelOverride
                    ?: normalizedStatus
                        .toGuardianCareStatusLabel(),

            modifier =
                Modifier.padding(
                    horizontal =
                        9.dp,

                    vertical =
                        5.dp,
                ),

            style =
                MaterialTheme
                    .typography
                    .labelSmall,

            color =
                colors.text,

            fontWeight =
                FontWeight.SemiBold,
        )
    }
}

@Composable
private fun GuardianAssignmentStatusBadge(
    assignment:
        GuardianCaregiverAssignment,
) {
    val isCompletionRequested =
        assignment.status ==
            "ACTIVE" &&
            assignment
                .caregiverCompletionRequestedAt !=
                null

    if (
        isCompletionRequested
    ) {
        Surface(
            color =
                Color(
                    0xFFFFFBEB,
                ),

            contentColor =
                Color(
                    0xFFB45309,
                ),

            shape =
                RoundedCornerShape(
                    8.dp,
                ),

            border =
                BorderStroke(
                    width =
                        1.dp,

                    color =
                        Color(
                            0xFFFDE68A,
                        ),
                ),
        ) {
            Text(
                text =
                    "돌봄 완료 확인 필요",

                modifier =
                    Modifier.padding(
                        horizontal =
                            9.dp,

                        vertical =
                            5.dp,
                    ),

                style =
                    MaterialTheme
                        .typography
                        .labelSmall,

                color =
                    Color(
                        0xFFB45309,
                    ),

                fontWeight =
                    FontWeight.SemiBold,
            )
        }

        return
    }

    GuardianPatientStatusBadge(
        status =
            assignment.status,
    )
}