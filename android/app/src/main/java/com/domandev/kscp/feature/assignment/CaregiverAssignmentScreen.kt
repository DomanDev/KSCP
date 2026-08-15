package com.domandev.kscp.feature.assignment

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.BorderStroke
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChipDefaults
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import java.text.NumberFormat
import java.time.LocalDate
import java.util.Locale
import java.time.ZoneId
import com.domandev.kscp.ui.theme.StatusAcceptedContainer
import com.domandev.kscp.ui.theme.StatusAcceptedContent
import com.domandev.kscp.ui.theme.StatusActiveContainer
import com.domandev.kscp.ui.theme.StatusActiveContent
import com.domandev.kscp.ui.theme.StatusClosedContainer
import com.domandev.kscp.ui.theme.StatusClosedContent
import com.domandev.kscp.ui.theme.StatusNegativeContainer
import com.domandev.kscp.ui.theme.StatusNegativeContent
import com.domandev.kscp.ui.theme.StatusPendingContainer
import com.domandev.kscp.ui.theme.StatusPendingContent
import com.domandev.kscp.ui.theme.CareDialogSurface
import com.domandev.kscp.ui.theme.CareOnPrimary
import com.domandev.kscp.ui.theme.CareSoftPrimary
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.data.repository.CaregiverCompletedCareHistory
import com.domandev.kscp.data.repository.CaregiverCompletedCareRecord
import com.domandev.kscp.feature.patient.CaregiverPatientDetailDialog
import com.domandev.kscp.ui.components.CareDialogActions
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

@Composable
fun CaregiverAssignmentsScreen(
    assignmentRepository:
        CaregiverAssignmentRepository,

    patientRepository:
        CaregiverPatientRepository,

    initialFilter:
        AssignmentFilter =
            AssignmentFilter.ALL,

    modifier:
        Modifier = Modifier,
) {
    val assignmentsViewModel:
        CaregiverAssignmentsViewModel =
        viewModel(
            factory =
                CaregiverAssignmentsViewModel
                    .Factory(
                        assignmentRepository,
                    ),
        )

    val uiState =
        assignmentsViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        initialFilter,
    ) {
        assignmentsViewModel
            .selectFilter(
                initialFilter,
            )
    }

    var patientDetailAssignment by
        remember {
            mutableStateOf<
                CaregiverAssignment?
            >(null)
        }

    var pendingAction by
        remember {
            mutableStateOf<
                Pair<
                    CaregiverAssignment,
                    AssignmentAction,
                >?
            >(null)
        }

    var scheduleAssignment by
        remember {
            mutableStateOf<
                CaregiverAssignment?
            >(null)
        }

    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(
                horizontal = 20.dp,
                vertical = 16.dp,
            ),
    ) {

        Text(
            text =
                "보호자가 보낸 배정 조건을 확인하고 수락하거나 거절할 수 있습니다.",
            modifier =
                Modifier.fillMaxWidth(),
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
            textAlign =
                TextAlign.Center,
        )

        Spacer(
            modifier =
                Modifier.height(16.dp),
        )

        AssignmentFilters(
            selectedFilter =
                uiState.selectedFilter,
            onFilterSelected =
                assignmentsViewModel::
                    selectFilter,
        )

        uiState.successMessage?.let {
            Spacer(
                modifier =
                    Modifier.height(12.dp),
            )

            Surface(
                color =
                    MaterialTheme
                        .colorScheme
                        .primaryContainer,
                shape =
                    MaterialTheme
                        .shapes
                        .medium,
            ) {
                Text(
                    text = it,
                    modifier =
                        Modifier.padding(
                            14.dp,
                        ),
                    color =
                        MaterialTheme
                            .colorScheme
                            .onPrimaryContainer,
                )
            }
        }

        uiState.errorMessage?.let {
            Spacer(
                modifier =
                    Modifier.height(12.dp),
            )

            Surface(
                color =
                    MaterialTheme
                        .colorScheme
                        .errorContainer,
                shape =
                    MaterialTheme
                        .shapes
                        .medium,
            ) {
                Column(
                    modifier =
                        Modifier.padding(
                            14.dp,
                        ),
                ) {
                    Text(
                        text = it,
                        color =
                            MaterialTheme
                                .colorScheme
                                .onErrorContainer,
                    )

                    TextButton(
                        onClick =
                            assignmentsViewModel::
                                loadAssignments,
                    ) {
                        Text("다시 불러오기")
                    }
                }
            }
        }

        Spacer(
            modifier =
                Modifier.height(12.dp),
        )

        when {
            uiState.isLoading &&
                !uiState.hasLoaded -> {
                Box(
                    modifier =
                        Modifier.fillMaxSize(),
                    contentAlignment =
                        Alignment.Center,
                ) {
                    CircularProgressIndicator()
                }
            }

            uiState.visibleAssignments
                .isEmpty() -> {
                EmptyAssignmentsContent(
                    selectedFilter =
                        uiState.selectedFilter,
                    modifier =
                        Modifier.fillMaxSize(),
                )
            }

            else -> {
                LazyColumn(
                    modifier =
                        Modifier.fillMaxSize(),
                    verticalArrangement =
                        Arrangement.spacedBy(
                            12.dp,
                        ),
                ) {
                    items(
                        items =
                            uiState
                                .visibleAssignments,
                        key = {
                            it.id
                        },
                    ) { assignment ->
                        AssignmentCard(
                            assignment =
                                assignment,
                            onClick = {
                                assignmentsViewModel
                                    .selectAssignment(
                                        assignment.id,
                                    )
                            },
                        )
                    }

                    item {
                        Spacer(
                            modifier =
                                Modifier.height(
                                    12.dp,
                                ),
                        )
                    }
                }
            }
        }
    }

    uiState.selectedAssignment?.let {
            assignment,
        ->

        AssignmentDetailDialog(
            assignment = assignment,
            isProcessing =
                uiState
                    .processingAssignmentId ==
                    assignment.id,
            onDismiss =
                assignmentsViewModel::
                    closeAssignmentDetail,
            onViewSchedule = {
                assignmentsViewModel
                    .closeAssignmentDetail()

                scheduleAssignment =
                    assignment
            },
            onViewPatient = {
                assignmentsViewModel
                    .closeAssignmentDetail()

                patientDetailAssignment =
                    assignment
            },
            onViewHistory = {
                assignmentsViewModel
                    .openCompletedHistory(
                        assignmentId =
                            assignment.id,
                    )
            },
            onAction = { action ->
                pendingAction =
                    assignment to action
            },
        )
    }

    pendingAction?.let {
            (assignment, action),
        ->

        AssignmentActionConfirmDialog(
            assignment = assignment,
            action = action,
            onDismiss = {
                pendingAction = null
            },
            onConfirm = {
                pendingAction = null

                assignmentsViewModel
                    .performAction(
                        assignmentId =
                            assignment.id,
                        action = action,
                    )
            },
        )
    }

    scheduleAssignment?.let {
            assignment,
        ->

        CaregiverAssignmentScheduleDialog(
            assignment = assignment,
            assignmentRepository =
                assignmentRepository,
            onDismiss = {
                scheduleAssignment = null
            },
        )
    }

    patientDetailAssignment
        ?.let {
            assignment ->

            CaregiverPatientDetailDialog(
                patientId =
                    assignment.patientId,

                patientRepository =
                    patientRepository,

                onDismiss = {
                    patientDetailAssignment =
                        null
                },
            )
        }
        
    if (
        uiState
            .isCompletedHistoryDialogOpen
    ) {
        CaregiverCompletedCareHistoryDialog(
            history =
                uiState
                    .completedHistory,

            isLoading =
                uiState
                    .isCompletedHistoryLoading,

            errorMessage =
                uiState
                    .completedHistoryErrorMessage,

            onDismiss =
                assignmentsViewModel::
                    closeCompletedHistory,
        )
    }

}

@Composable
private fun AssignmentFilters(
    selectedFilter:
        AssignmentFilter,
    onFilterSelected:
        (AssignmentFilter) -> Unit,
) {
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .horizontalScroll(
                    rememberScrollState(),
                ),
        horizontalArrangement =
            Arrangement.spacedBy(8.dp),
    ) {
        AssignmentFilter.entries
            .forEach { filter ->
                FilterChip(
                    selected =
                        selectedFilter ==
                            filter,
                    onClick = {
                        onFilterSelected(
                            filter,
                        )
                    },
                    label = {
                        Text(
                            filter.label(),
                        )
                    },
                    colors =
                        FilterChipDefaults
                            .filterChipColors(
                                containerColor =
                                    MaterialTheme
                                        .colorScheme
                                        .surface,
                                labelColor =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                                selectedContainerColor =
                                    MaterialTheme
                                        .colorScheme
                                        .primaryContainer,
                                selectedLabelColor =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,
                            ),
                )
            }
    }
}

@Composable
private fun AssignmentCard(
    assignment: CaregiverAssignment,
    onClick: () -> Unit,
) {
    Card(
        onClick = onClick,
        modifier =
            Modifier.fillMaxWidth(),
        colors =
            CardDefaults.cardColors(
                containerColor =
                    MaterialTheme
                        .colorScheme
                        .surface,
                contentColor =
                    MaterialTheme
                        .colorScheme
                        .onSurface,
            ),
        elevation =
            CardDefaults.cardElevation(
                defaultElevation = 0.dp,
                pressedElevation = 1.dp,
            ),
        border =
            BorderStroke(
                width = 1.dp,
                color =
                    MaterialTheme
                        .colorScheme
                        .outlineVariant,
            ),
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
                Text(
                    text =
                        assignment.patientName,
                    style =
                        MaterialTheme
                            .typography
                            .titleMedium,
                    fontWeight =
                        FontWeight.Bold,
                )

                AssignmentStatusBadge(
                    status =
                        assignment.status,

                    completionRequestedAt =
                        assignment
                            .caregiverCompletionRequestedAt,
                )
            }

            Spacer(
                modifier =
                    Modifier.height(12.dp),
            )

            Text(
                text =
                    "${assignment.startDate} ~ ${assignment.endDate}",
                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )

            Spacer(
                modifier =
                    Modifier.height(6.dp),
            )

            Text(
                text =
                    "시급: ${formatHourlyRate(assignment.hourlyRate)}",
            )

            assignment.guardianName?.let {
                Spacer(
                    modifier =
                        Modifier.height(6.dp),
                )

                Text(
                    text = "보호자: $it",
                )
            }

            Spacer(
                modifier =
                    Modifier.height(10.dp),
            )

            if (
                assignment.status ==
                    CaregiverAssignment
                        .STATUS_COMPLETED
            ) {
                Text(
                    text =
                        "돌봄이 완료되었습니다. 완료 기록에서 보호자가 남긴 리뷰를 확인할 수 있습니다.",

                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,

                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,

                    fontWeight =
                        FontWeight.SemiBold,
                )

                Spacer(
                    modifier =
                        Modifier.height(
                            8.dp,
                        ),
                )
            } else if (
                assignment
                    .isCompletionRequested
            ) {
                Text(
                    text =
                        "돌봄 완료 요청 가능",

                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,

                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,

                    fontWeight =
                        FontWeight.SemiBold,
                )

                Spacer(
                    modifier =
                        Modifier.height(
                            8.dp,
                        ),
                )
            }

            Text(
                text = "상세보기",
                color =
                    MaterialTheme
                        .colorScheme
                        .primary,
                fontWeight =
                    FontWeight.SemiBold,
            )
        }
    }
}

@Composable
private fun AssignmentDetailDialog(
    assignment:
        CaregiverAssignment,
    isProcessing: Boolean,
    onDismiss: () -> Unit,
    onViewSchedule: () -> Unit,
    onViewPatient:
        () -> Unit,
    onViewHistory:
        () -> Unit,
    onAction:
        (AssignmentAction) -> Unit,
) {
    val canStartToday =
        assignment
            .isTodayWithinPeriod()

    val canRequestCompletion =
        assignment
            .canRequestCompletionToday()

    AlertDialog(
        onDismissRequest = {
            if (!isProcessing) {
                onDismiss()
            }
        },
        containerColor =
            CareDialogSurface,
        tonalElevation =
            0.dp,
        title = {
            Text(
                text =
                    "${assignment.patientName} 환자 배정",
            )
        },
        text = {
            Column(
                modifier =
                    Modifier.verticalScroll(
                        rememberScrollState(),
                    ),
            ) {
                AssignmentStatusBadge(
                    status =
                        assignment.status,

                    completionRequestedAt =
                        assignment
                            .caregiverCompletionRequestedAt,
                )

                Spacer(
                    modifier =
                        Modifier.height(16.dp),
                )

                AssignmentDetailRow(
                    label = "배정 기간",
                    value =
                        "${assignment.startDate} ~ ${assignment.endDate}",
                )

                AssignmentDetailRow(
                    label =
                        "예정 근무 요일",

                    value =
                        if (
                            assignment.workDays
                                .isEmpty()
                        ) {
                            "미지정"
                        } else {
                            assignment.workDays
                                .toAssignmentWorkDayLabel()
                        },
                )

                AssignmentDetailRow(
                    label =
                        "예정 근무 시간",

                    value =
                        if (
                            assignment.dailyStartTime !=
                                null &&
                            assignment.dailyEndTime !=
                                null
                        ) {
                            "${assignment.dailyStartTime.toAssignmentShortTime()} ~ ${assignment.dailyEndTime.toAssignmentShortTime()}"
                        } else {
                            "미지정"
                        },
                )

                AssignmentDetailRow(
                    label = "시급",
                    value =
                        formatHourlyRate(
                            assignment.hourlyRate,
                        ),
                )

                AssignmentDetailRow(
                    label = "보호자",
                    value =
                        assignment.guardianName
                            ?: "정보 없음",
                )

                AssignmentDetailRow(
                    label = "환자 성별",
                    value =
                        assignment.patientGender
                            .toGenderLabel(),
                )

                AssignmentDetailRow(
                    label = "요청 메모",
                    value =
                        assignment.memo
                            ?: "등록된 메모가 없습니다.",
                )

                HorizontalDivider(
                    modifier =
                        Modifier.padding(
                            vertical = 16.dp,
                        ),
                )

                Column(
                    modifier =
                        Modifier.fillMaxWidth(),
                    verticalArrangement =
                        Arrangement.spacedBy(
                            12.dp,
                        ),
                ) {
                    if (
                        assignment
                            .canViewPatientDetail
                    ) {
                        OutlinedButton(
                            onClick =
                                onViewPatient,
                            modifier =
                                Modifier.fillMaxWidth(),
                            enabled =
                                !isProcessing,
                            border =
                                BorderStroke(
                                    width = 1.dp,
                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .outlineVariant,
                                ),
                            colors =
                                ButtonDefaults
                                    .outlinedButtonColors(
                                        containerColor =
                                            MaterialTheme
                                                .colorScheme
                                                .surface,
                                        contentColor =
                                            MaterialTheme
                                                .colorScheme
                                                .onSurface,
                                        disabledContainerColor =
                                            MaterialTheme
                                                .colorScheme
                                                .surface,
                                        disabledContentColor =
                                            MaterialTheme
                                                .colorScheme
                                                .onSurface
                                                .copy(
                                                    alpha = 0.38f,
                                                ),
                                    ),
                        ) {
                            Text(
                                text = "환자 정보 보기",
                                fontWeight =
                                    FontWeight.SemiBold,
                            )
                        }
                    }

                    if (assignment.canViewSchedule) {
                        OutlinedButton(
                            onClick =
                                onViewSchedule,
                            modifier =
                                Modifier.fillMaxWidth(),
                            enabled =
                                !isProcessing,
                            border =
                                BorderStroke(
                                    width = 1.dp,
                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .outlineVariant,
                                ),
                            colors =
                                ButtonDefaults
                                    .outlinedButtonColors(
                                        containerColor =
                                            MaterialTheme
                                                .colorScheme
                                                .surface,
                                        contentColor =
                                            MaterialTheme
                                                .colorScheme
                                                .onSurface,
                                        disabledContainerColor =
                                            MaterialTheme
                                                .colorScheme
                                                .surface,
                                        disabledContentColor =
                                            MaterialTheme
                                                .colorScheme
                                                .onSurface
                                                .copy(
                                                    alpha = 0.38f,
                                                ),
                                    ),
                                ) {
                                    Text(
                                        text =
                                            "AI 케어 일정 보기",
                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )
                                }
                    }

                    when (assignment.status) {
                        CaregiverAssignment
                            .STATUS_REQUESTED -> {
                            Button(
                                onClick = {
                                    onAction(
                                        AssignmentAction
                                            .ACCEPT,
                                    )
                                },
                                modifier =
                                    Modifier
                                        .fillMaxWidth(),
                                enabled =
                                    !isProcessing,
                                colors =
                                    ButtonDefaults
                                        .buttonColors(
                                            containerColor =
                                                CareSoftPrimary,
                                            contentColor =
                                                CareOnPrimary,
                                        ),
                            ) {
                                Text("배정 수락")
                            }

                            OutlinedButton(
                                onClick = {
                                    onAction(
                                        AssignmentAction
                                            .REJECT,
                                    )
                                },
                                modifier =
                                    Modifier
                                        .fillMaxWidth(),
                                enabled =
                                    !isProcessing,
                                border =
                                    BorderStroke(
                                        width = 1.dp,
                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .error
                                                .copy(
                                                    alpha =
                                                        0.45f,
                                                ),
                                    ),
                                colors =
                                    ButtonDefaults
                                        .outlinedButtonColors(
                                            containerColor =
                                                MaterialTheme
                                                    .colorScheme
                                                    .errorContainer
                                                    .copy(
                                                        alpha = 0.35f,
                                                    ),
                                            contentColor =
                                                MaterialTheme
                                                    .colorScheme
                                                    .error,
                                            disabledContainerColor =
                                                MaterialTheme
                                                    .colorScheme
                                                    .errorContainer
                                                    .copy(
                                                        alpha = 0.18f,
                                                    ),
                                            disabledContentColor =
                                                MaterialTheme
                                                    .colorScheme
                                                    .error
                                                    .copy(
                                                        alpha = 0.38f,
                                                    ),
                                        ),
                            ) {
                                Text("배정 거절")
                            }
                        }

                        CaregiverAssignment
                            .STATUS_ACCEPTED -> {
                            Button(
                                onClick = {
                                    onAction(
                                        AssignmentAction
                                            .START,
                                    )
                                },
                                modifier =
                                    Modifier
                                        .fillMaxWidth(),
                                enabled =
                                    !isProcessing &&
                                        canStartToday,
                                colors =
                                    ButtonDefaults
                                        .buttonColors(
                                            containerColor =
                                                CareSoftPrimary,
                                            contentColor =
                                                CareOnPrimary,
                                        ),
                            ) {
                                Text("돌봄 시작")
                            }

                            if (!canStartToday) {
                                Text(
                                    text =
                                        "돌봄 시작은 배정 기간 안에서만 가능합니다.",
                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .onSurfaceVariant,
                                    style =
                                        MaterialTheme
                                            .typography
                                            .bodySmall,
                                )
                            }
                        }

                        CaregiverAssignment
                            .STATUS_ACTIVE -> {

                            when {
                                assignment
                                    .isCompletionRequested -> {

                                    Surface(
                                        modifier =
                                            Modifier.fillMaxWidth(),

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .primaryContainer,

                                        shape =
                                            MaterialTheme
                                                .shapes
                                                .medium,
                                    ) {
                                        Column(
                                            modifier =
                                                Modifier.padding(
                                                    14.dp,
                                                ),

                                            verticalArrangement =
                                                Arrangement.spacedBy(
                                                    6.dp,
                                                ),
                                        ) {
                                            Text(
                                                text =
                                                    "돌봄 완료 요청 완료",

                                                color =
                                                    MaterialTheme
                                                        .colorScheme
                                                        .onPrimaryContainer,

                                                fontWeight =
                                                    FontWeight.Bold,
                                            )

                                            Text(
                                                text =
                                                    "보호자가 돌봄 내용을 확인하고 완료를 확정할 때까지 기다려 주세요.",

                                                color =
                                                    MaterialTheme
                                                        .colorScheme
                                                        .onPrimaryContainer,
                                            )

                                            Text(
                                                text =
                                                    "완료 요청 후에는 돌봄 기록을 새로 작성하거나 수정할 수 없습니다.",

                                                color =
                                                    MaterialTheme
                                                        .colorScheme
                                                        .onPrimaryContainer,

                                                style =
                                                    MaterialTheme
                                                        .typography
                                                        .bodySmall,
                                            )
                                        }
                                    }
                                }

                                canRequestCompletion -> {

                                    Text(
                                        text =
                                            "배정 기간이 종료되어 돌봄 완료를 요청할 수 있습니다.",

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .primary,

                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )

                                    Button(
                                        onClick = {
                                            onAction(
                                                AssignmentAction
                                                    .REQUEST_COMPLETION,
                                            )
                                        },

                                        modifier =
                                            Modifier.fillMaxWidth(),

                                        enabled =
                                            !isProcessing,

                                        colors =
                                            ButtonDefaults
                                                .buttonColors(
                                                    containerColor =
                                                        CareSoftPrimary,

                                                    contentColor =
                                                        CareOnPrimary,
                                                ),
                                    ) {
                                        Text(
                                            "돌봄 완료 요청",
                                        )
                                    }

                                    Text(
                                        text =
                                            "보호자 확인 전까지 배정 상태는 진행 중으로 유지됩니다.",

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .onSurfaceVariant,

                                        style =
                                            MaterialTheme
                                                .typography
                                                .bodySmall,
                                    )
                                }

                                else -> {

                                    Text(
                                        text =
                                            "현재 돌봄이 진행 중입니다.",

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .primary,

                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )

                                    Text(
                                        text =
                                            "돌봄 완료 요청은 배정 종료일인 ${assignment.endDate}부터 가능합니다.",

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .onSurfaceVariant,

                                        style =
                                            MaterialTheme
                                                .typography
                                                .bodySmall,
                                    )
                                }
                            }
                        }

                        CaregiverAssignment
                            .STATUS_COMPLETED -> {

                            Text(
                                text =
                                    "보호자가 돌봄 완료를 확정했습니다.",

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,

                                fontWeight =
                                    FontWeight.SemiBold,
                            )

                            Text(
                                text =
                                    "완료 기록에서 전체 돌봄 기록과 보호자가 남긴 별점·후기를 확인할 수 있습니다.",

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,

                                style =
                                    MaterialTheme
                                        .typography
                                        .bodySmall,
                            )

                            OutlinedButton(
                                onClick =
                                    onViewHistory,

                                modifier =
                                    Modifier.fillMaxWidth(),

                                enabled =
                                    !isProcessing,
                            ) {
                                Text(
                                    "완료 기록 보기",
                                )
                            }
                        }

                        else -> {
                            Text(
                                text =
                                    "종료되었거나 처리할 수 없는 배정입니다.",
                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )
                        }
                    }
                }

                if (isProcessing) {
                    Spacer(
                        modifier =
                            Modifier.height(
                                16.dp,
                            ),
                    )

                    Row(
                        verticalAlignment =
                            Alignment.CenterVertically,
                        horizontalArrangement =
                            Arrangement.spacedBy(
                                10.dp,
                            ),
                    ) {
                        CircularProgressIndicator()

                        Text(
                            "배정 상태를 변경하고 있습니다.",
                        )
                    }
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = onDismiss,
                enabled =
                    !isProcessing,
                colors =
                    ButtonDefaults
                        .textButtonColors(
                            contentColor =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        ),
            ) {
                Text("닫기")
            }
        },
    )
}

@Composable
private fun CaregiverCompletedCareHistoryDialog(
    history:
        CaregiverCompletedCareHistory?,

    isLoading:
        Boolean,

    errorMessage:
        String?,

    onDismiss:
        () -> Unit,
) {
    AlertDialog(
        onDismissRequest =
            onDismiss,

        title = {
            Text(
                text =
                    "완료 돌봄 이력",

                fontWeight =
                    FontWeight.Bold,
            )
        },

        text = {
            when {
                isLoading -> {
                    Column(
                        verticalArrangement =
                            Arrangement.spacedBy(
                                12.dp,
                            ),
                    ) {
                        CircularProgressIndicator()

                        Text(
                            "완료된 돌봄 이력을 불러오는 중입니다.",
                        )
                    }
                }

                errorMessage !=
                    null -> {

                    Text(
                        text =
                            errorMessage,

                        color =
                            MaterialTheme
                                .colorScheme
                                .error,
                    )
                }

                history !=
                    null -> {

                    LazyColumn(
                        verticalArrangement =
                            Arrangement.spacedBy(
                                12.dp,
                            ),
                    ) {
                        item {
                            Card(
                                modifier =
                                    Modifier.fillMaxWidth(),
                            ) {
                                Column(
                                    modifier =
                                        Modifier.padding(
                                            16.dp,
                                        ),

                                    verticalArrangement =
                                        Arrangement.spacedBy(
                                            6.dp,
                                        ),
                                ) {
                                    Text(
                                        text =
                                            history.patientName,

                                        style =
                                            MaterialTheme
                                                .typography
                                                .titleLarge,

                                        fontWeight =
                                            FontWeight.Bold,
                                    )

                                    Text(
                                        "상태: 돌봄 완료",
                                    )

                                    Text(
                                        text =
                                            "배정 기간: ${history.startDate} ~ ${history.endDate}",
                                    )

                                    Text(
                                        text =
                                            "완료일: ${history.completedAt.toCaregiverHistoryDateTime()}",
                                    )

                                    Text(
                                        text =
                                            "돌봄 기록: ${history.careRecords.size}건",
                                    )

                                    Text(
                                        text =
                                            "시급: ${formatHourlyRate(history.hourlyRate)}",
                                    )

                                    history.assignmentMemo
                                        ?.let {
                                            memo ->

                                            Text(
                                                text =
                                                    "배정 메모: ${memo}",
                                            )
                                        }
                                }
                            }
                        }

                        item {
                            Text(
                                text =
                                    "보호자 리뷰",

                                style =
                                    MaterialTheme
                                        .typography
                                        .titleMedium,

                                fontWeight =
                                    FontWeight.Bold,
                            )
                        }

                        item {
                            Card(
                                modifier =
                                    Modifier.fillMaxWidth(),
                            ) {
                                Column(
                                    modifier =
                                        Modifier.padding(
                                            16.dp,
                                        ),

                                    verticalArrangement =
                                        Arrangement.spacedBy(
                                            8.dp,
                                        ),
                                ) {
                                    val review =
                                        history.review

                                    if (
                                        review ==
                                        null
                                    ) {
                                        Text(
                                            "등록된 리뷰가 없습니다.",
                                        )
                                    } else {
                                        Text(
                                            text =
                                                "★".repeat(
                                                    review.rating,
                                                ) +
                                                    "☆".repeat(
                                                        5 -
                                                            review.rating,
                                                    ),

                                            fontWeight =
                                                FontWeight.Bold,
                                        )

                                        Text(
                                            text =
                                                review.comment
                                                    ?: "별점만 작성된 리뷰입니다.",
                                        )

                                        Text(
                                            text =
                                                "리뷰 작성일: ${review.createdAt.toCaregiverHistoryDateTime()}",

                                            style =
                                                MaterialTheme
                                                    .typography
                                                    .bodySmall,

                                            color =
                                                MaterialTheme
                                                    .colorScheme
                                                    .onSurfaceVariant,
                                        )
                                    }
                                }
                            }
                        }

                        item {
                            Text(
                                text =
                                    "돌봄 기록",

                                style =
                                    MaterialTheme
                                        .typography
                                        .titleMedium,

                                fontWeight =
                                    FontWeight.Bold,
                            )
                        }

                        if (
                            history.careRecords
                                .isEmpty()
                        ) {
                            item {
                                Text(
                                    text =
                                        "작성된 돌봄 기록이 없습니다.",

                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .onSurfaceVariant,
                                )
                            }
                        } else {
                            items(
                                items =
                                    history.careRecords,

                                key = {
                                    it.id
                                },
                            ) {
                                record ->

                                CaregiverCompletedRecordCard(
                                    record =
                                        record,
                                )
                            }
                        }
                    }
                }

                else -> {
                    Text(
                        "완료된 돌봄 이력을 찾을 수 없습니다.",
                    )
                }
            }
        },

        confirmButton = {
            TextButton(
                onClick =
                    onDismiss,
            ) {
                Text(
                    "닫기",
                )
            }
        },
    )
}

@Composable
private fun CaregiverCompletedRecordCard(
    record:
        CaregiverCompletedCareRecord,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    14.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    10.dp,
                ),
        ) {
            Row {
                Text(
                    text =
                        record.careDate,

                    fontWeight =
                        FontWeight.Bold,
                )

                if (
                    record.riskLevel ==
                    "HIGH"
                ) {
                    Text(
                        text =
                            "  ·  주의 기록",

                        color =
                            MaterialTheme
                                .colorScheme
                                .error,

                        fontWeight =
                            FontWeight.Bold,
                    )
                }
            }

            if (
                record.workMinutes >
                0 ||
                record.nightMinutes >
                0 ||
                record.holidayMinutes >
                0
            ) {
                Text(
                    text =
                        "근무 ${record.workMinutes}분 · 야간 ${record.nightMinutes}분 · 휴일 ${record.holidayMinutes}분",

                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,
                )
            }

            CaregiverHistoryJsonSection(
                title =
                    "체크리스트",

                value =
                    record.checklist,
            )

            CaregiverHistoryJsonSection(
                title =
                    "스케줄 체크리스트",

                value =
                    record.scheduleChecklist,
            )

            CaregiverHistoryJsonSection(
                title =
                    "관찰",

                value =
                    record.observation,
            )

            CaregiverHistoryJsonSection(
                title =
                    "식사 · 영양",

                value =
                    record.meals,
            )

            CaregiverHistoryJsonSection(
                title =
                    "배변 · 수면",

                value =
                    record.bowelSleep,
            )

            CaregiverHistoryJsonSection(
                title =
                    "인수인계",

                value =
                    record.handover,
            )
        }
    }
}

@Composable
private fun CaregiverHistoryJsonSection(
    title:
        String,

    value:
        JsonObject,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                4.dp,
            ),
    ) {
        Text(
            text =
                title,

            fontWeight =
                FontWeight.SemiBold,
        )

        if (
            value.isEmpty()
        ) {
            Text(
                text =
                    "기록 없음",

                style =
                    MaterialTheme
                        .typography
                        .bodySmall,

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )
        } else {
            value.entries
                .forEach {
                    (
                        key,
                        item,
                    ) ->

                    Text(
                        text =
                            "${key.toCaregiverHistoryLabel()}: ${item.toCaregiverHistoryText()}",

                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                    )
                }
        }
    }
}

@Composable
private fun AssignmentActionConfirmDialog(
    assignment:
        CaregiverAssignment,
    action: AssignmentAction,
    onDismiss: () -> Unit,
    onConfirm: () -> Unit,
) {
    val title =
        when (action) {
            AssignmentAction.ACCEPT ->
                "배정 요청 수락"

            AssignmentAction.REJECT ->
                "배정 요청 거절"

            AssignmentAction.START ->
                "돌봄 시작"

            AssignmentAction.REQUEST_COMPLETION ->
                "돌봄 완료 요청"
        }

    val message =
        when (action) {
            AssignmentAction.ACCEPT ->
                "${assignment.patientName} 환자 배정 요청을 수락하시겠습니까?"

            AssignmentAction.REJECT ->
                "${assignment.patientName} 환자 배정 요청을 거절하시겠습니까?"

            AssignmentAction.START ->
                "${assignment.patientName} 환자의 돌봄을 시작하시겠습니까?"

            AssignmentAction.REQUEST_COMPLETION ->
                "${assignment.patientName} 환자의 돌봄 완료를 보호자에게 요청하시겠습니까?\n\n완료 요청 후에는 돌봄 기록을 새로 작성하거나 수정할 수 없으며, 보호자가 별점과 후기를 작성하고 완료를 확정할 때까지 기다리게 됩니다."
        }   

    AlertDialog(
        onDismissRequest =
            onDismiss,
        title = {
            Text(title)
        },
        text = {
            Text(message)
        },
        confirmButton = {
            CareDialogActions(
                primaryLabel =
                    when (
                        action
                    ) {
                        AssignmentAction.ACCEPT ->
                            "수락"

                        AssignmentAction.REJECT ->
                            "거절"

                        AssignmentAction.START ->
                            "시작"

                        AssignmentAction.REQUEST_COMPLETION ->
                            "완료 요청"
                    },

                onPrimaryClick =
                    onConfirm,

                secondaryLabel =
                    "취소",

                onSecondaryClick =
                    onDismiss,
            )
        },

        dismissButton = {},
    )
}

@Composable
private fun AssignmentDetailRow(
    label: String,
    value: String,
) {
    Column(
        modifier =
            Modifier.padding(
                bottom = 12.dp,
            ),
    ) {
        Text(
            text = label,
            style =
                MaterialTheme
                    .typography
                    .labelMedium,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )

        Spacer(
            modifier =
                Modifier.height(3.dp),
        )

        Text(
            text = value,
        )
    }
}

@Composable
private fun AssignmentStatusBadge(
    status: String,

    completionRequestedAt:
        String? = null,
) {
    val isCompletionPending =
    status ==
        CaregiverAssignment
            .STATUS_ACTIVE &&
        completionRequestedAt !=
        null
        
    val colors =
        if (
            isCompletionPending
        ) {
            StatusPendingContainer to
                StatusPendingContent
        } else {
            when (status) {
                CaregiverAssignment
                    .STATUS_REQUESTED ->
                    StatusPendingContainer to
                        StatusPendingContent

                CaregiverAssignment
                    .STATUS_ACCEPTED ->
                    StatusAcceptedContainer to
                        StatusAcceptedContent

                CaregiverAssignment
                    .STATUS_ACTIVE ->
                    StatusActiveContainer to
                        StatusActiveContent

                CaregiverAssignment
                    .STATUS_REJECTED,
                CaregiverAssignment
                    .STATUS_CANCELLED,
                ->
                    StatusNegativeContainer to
                        StatusNegativeContent

                CaregiverAssignment
                    .STATUS_COMPLETED ->
                    StatusClosedContainer to
                        StatusClosedContent

                else ->
                    StatusClosedContainer to
                        StatusClosedContent
            }
        }

    Surface(
        color =
            colors.first,
        contentColor =
            colors.second,
        shape =
            MaterialTheme
                .shapes
                .small,
    ) {
        Text(
            text =
                if (
                    isCompletionPending
                ) {
                    "보호자 완료 확인 대기"
                } else {
                    status.toStatusLabel()
                },
            modifier =
                Modifier.padding(
                    horizontal = 10.dp,
                    vertical = 5.dp,
                ),
            color =
                colors.second,
            style =
                MaterialTheme
                    .typography
                    .labelMedium,
            fontWeight =
                FontWeight.SemiBold,
        )
    }
}

@Composable
private fun EmptyAssignmentsContent(
    selectedFilter:
        AssignmentFilter,
    modifier: Modifier = Modifier,
) {
    Box(
        modifier = modifier,
        contentAlignment =
            Alignment.Center,
    ) {
        Text(
            text =
                when (selectedFilter) {
                    AssignmentFilter.ALL ->
                        "받은 배정 요청이 없습니다."

                    AssignmentFilter.REQUESTED ->
                        "응답 대기 중인 요청이 없습니다."

                    AssignmentFilter.CONFIRMED ->
                        "수락하거나 진행 중인 배정이 없습니다."

                    AssignmentFilter.CLOSED ->
                        "종료된 배정 내역이 없습니다."
                },
            textAlign =
                TextAlign.Center,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )
    }
}

private fun AssignmentFilter.label():
    String {
    return when (this) {
        AssignmentFilter.ALL ->
            "전체"

        AssignmentFilter.REQUESTED ->
            "응답 대기"

        AssignmentFilter.CONFIRMED ->
            "확정·진행"

        AssignmentFilter.CLOSED ->
            "종료"
    }
}

private fun String.toStatusLabel():
    String {
    return when (this) {
        CaregiverAssignment
            .STATUS_REQUESTED ->
            "응답 대기"

        CaregiverAssignment
            .STATUS_ACCEPTED ->
            "수락 완료"

        CaregiverAssignment
            .STATUS_ACTIVE ->
            "돌봄 진행"

        CaregiverAssignment
            .STATUS_REJECTED ->
            "거절"

        CaregiverAssignment
            .STATUS_CANCELLED ->
            "취소"

        CaregiverAssignment
            .STATUS_COMPLETED ->
            "완료"

        else ->
            this
    }
}

private fun String?.toGenderLabel():
    String {
    return when (this) {
        "MALE", "남", "남자" ->
            "남성"

        "FEMALE", "여", "여자" ->
            "여성"

        "OTHER", "기타" ->
            "기타"

        else ->
            "정보 없음"
    }
}

private fun formatHourlyRate(
    value: String?,
): String {
    val amount =
        value
            ?.toBigDecimalOrNull()
            ?.toLong()

    if (amount == null) {
        return "협의"
    }

    return NumberFormat
        .getNumberInstance(
            Locale.KOREA,
        )
        .format(amount) + "원"
}

private fun CaregiverAssignment
    .isTodayWithinPeriod():
    Boolean {
    return try {
        val today =
            LocalDate.now(
                ZoneId.of(
                    "Asia/Seoul",
                ),
            )

        val start =
            LocalDate.parse(
                startDate,
            )

        val end =
            LocalDate.parse(
                endDate,
            )

        !today.isBefore(start) &&
            !today.isAfter(end)

    } catch (
        _: Exception
    ) {
        false
    }
}

private fun CaregiverAssignment
    .canRequestCompletionToday():
    Boolean {

    if (
        status !=
        CaregiverAssignment
            .STATUS_ACTIVE ||
        caregiverCompletionRequestedAt !=
        null
    ) {
        return false
    }

    return try {
        val today =
            LocalDate.now(
                ZoneId.of(
                    "Asia/Seoul",
                ),
            )

        val assignmentEnd =
            LocalDate.parse(
                endDate,
            )

        !today.isBefore(
            assignmentEnd,
        )

    } catch (
        _: Exception
    ) {
        false
    }
}

private fun List<String>
    .toAssignmentWorkDayLabel():
    String {

    val labels =
        mapOf(
            "MON" to "월",
            "TUE" to "화",
            "WED" to "수",
            "THU" to "목",
            "FRI" to "금",
            "SAT" to "토",
            "SUN" to "일",
        )

    return map {
        day ->

        labels[day] ?: day
    }.joinToString(
        separator = ", ",
    )
}

private fun String.toAssignmentShortTime():
    String {

    val normalized =
        trim()

    return if (
        normalized.length >=
        5
    ) {
        normalized.take(5)
    } else {
        normalized
    }
}

private fun String.toCaregiverHistoryLabel():
    String {

    return when (
        this
    ) {
        "energy" ->
            "활력"

        "appetite" ->
            "식욕"

        "mood" ->
            "기분"

        "communication" ->
            "의사소통"

        "bodyTemperature" ->
            "체온"

        "intake" ->
            "섭취량"

        "water" ->
            "수분"

        "memo" ->
            "메모"

        "bowelCount" ->
            "배변 횟수"

        "bowelType" ->
            "배변 상태"

        "bowelIssue" ->
            "배변 이상"

        "sleepHours" ->
            "수면 시간"

        "nightWake" ->
            "야간 각성"

        "sleepQuality" ->
            "수면 상태"

        "observationMemo" ->
            "관찰 메모"

        "nextCareMemo" ->
            "다음 돌봄 메모"

        "checked" ->
            "완료"

        "note" ->
            "메모"

        else ->
            this
    }
}

private fun JsonElement
    .toCaregiverHistoryText():
    String {

    return when (
        this
    ) {
        JsonNull ->
            "-"

        is JsonPrimitive ->
            content

        is JsonArray ->
            if (
                isEmpty()
            ) {
                "-"
            } else {
                joinToString(
                    separator =
                        ", ",
                ) {
                    it.toCaregiverHistoryText()
                }
            }

        is JsonObject ->
            if (
                isEmpty()
            ) {
                "-"
            } else {
                entries.joinToString(
                    separator =
                        ", ",
                ) {
                    (
                        key,
                        value,
                    ) ->

                    "${key.toCaregiverHistoryLabel()}: ${value.toCaregiverHistoryText()}"
                }
            }

        else ->
            toString()
    }
}

private fun String?.toCaregiverHistoryDateTime():
    String {

    if (
        this ==
        null
    ) {
        return "-"
    }

    return replace(
        "T",
        " ",
    )
        .replace(
            "Z",
            "",
        )
        .take(
            16,
        )
}