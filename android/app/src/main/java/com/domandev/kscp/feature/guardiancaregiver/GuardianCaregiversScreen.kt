package com.domandev.kscp.feature.guardiancaregiver

import java.util.Locale
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.feature.guardianpatient.toGuardianPatientGenderLabel
import com.domandev.kscp.data.repository.GuardianAvailableCaregiver
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.GuardianCaregiverReviews
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.data.repository.GuardianCaregiverAssignment
import com.domandev.kscp.data.repository.GuardianCompletedCareHistory
import com.domandev.kscp.data.repository.GuardianCompletedCareRecord
import com.domandev.kscp.ui.components.CareOutlinedCard
import com.domandev.kscp.ui.components.CareDialogActions
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive

@Composable
fun GuardianCaregiversScreen(
    repository:
        GuardianCaregiverRepository,

    patientRepository:
        GuardianPatientRepository,

    surveyRepository:
        GuardianSurveyRepository,

    initialCompletedHistoryAssignmentId:
        String? = null,

    onInitialCompletedHistoryConsumed:
        () -> Unit = {},

    modifier:
        Modifier = Modifier,
) {
    val viewModel:
        GuardianCaregiversViewModel =
        viewModel(
            factory =
                GuardianCaregiversViewModel
                    .Factory(
                        repository =
                            repository,
                        patientRepository =
                            patientRepository,
                        surveyRepository =
                            surveyRepository,
                    ),
        )

    val uiState =
        viewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    LaunchedEffect(
        initialCompletedHistoryAssignmentId,
        uiState.assignments,
    ) {
        val assignmentId =
            initialCompletedHistoryAssignmentId
                ?: return@LaunchedEffect

        val targetExists =
            uiState.assignments
                .any {
                    assignment ->

                    assignment.id ==
                        assignmentId &&
                        assignment.status ==
                        "COMPLETED"
                }

        if (
            !targetExists
        ) {
            return@LaunchedEffect
        }

        viewModel.openCompletedHistory(
            assignmentId,
        )

        onInitialCompletedHistoryConsumed()
    }

    when {
        uiState.isLoading -> {
            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(
                            24.dp,
                        ),
                verticalArrangement =
                    Arrangement.Center,
            ) {
                CircularProgressIndicator()

                Text(
                    text =
                        "신청 가능한 간병인을 불러오는 중입니다.",
                    modifier =
                        Modifier.padding(
                            top = 16.dp,
                        ),
                )
            }
        }

        uiState.errorMessage != null -> {
            Column(
                modifier =
                    modifier
                        .fillMaxSize()
                        .padding(
                            24.dp,
                        ),
                verticalArrangement =
                    Arrangement.spacedBy(
                        16.dp,
                    ),
            ) {
                Text(
                    text =
                        uiState.errorMessage,
                    color =
                        MaterialTheme
                            .colorScheme
                            .error,
                )

                Button(
                    onClick =
                        viewModel::
                            loadCaregivers,
                ) {
                    Text(
                        "다시 불러오기",
                    )
                }
            }
        }

        else -> {
            CaregiverListContent(
                uiState =
                    uiState,
                onDetailClick =
                    viewModel::
                        openCaregiverDetail,
                onAssignClick =
                    viewModel::
                        openAssignment,
                onCancelAssignment =
                    viewModel::
                        cancelAssignment,

                onCompleteAssignment =
                    viewModel::
                        openCompletion,

                onCompletedHistory =
                    viewModel::
                        openCompletedHistory,

                onReloadAssignments =
                    viewModel::
                        loadAssignments,
                modifier =
                    modifier,
            )
        }
    }

    if (
        uiState.isDetailOpen ||
        uiState.detailErrorMessage != null
    ) {
        CaregiverDetailDialog(
            caregiver =
                uiState
                    .selectedCaregiver,

            reviews =
                uiState
                    .selectedReviews,

            isLoading =
                uiState
                    .isDetailLoading,

            detailErrorMessage =
                uiState
                    .detailErrorMessage,

            reviewErrorMessage =
                uiState
                    .reviewErrorMessage,

            onDismiss =
                viewModel::
                    closeCaregiverDetail,
        )
    }

    if (
        uiState.isAssignmentDialogOpen
    ) {
        GuardianCaregiverAssignmentDialog(
            uiState =
                uiState,

            onPatientSelect =
                viewModel::
                    selectAssignmentPatient,

            onHourlyRateChange =
                viewModel::
                    updateHourlyRate,

            onStartDateChange =
                viewModel::
                    updateStartDate,

            onEndDateChange =
                viewModel::
                    updateEndDate,

            onWorkDayToggle =
                viewModel::
                    toggleWorkDay,

            onDailyStartTimeChange =
                viewModel::
                    updateDailyStartTime,

            onDailyEndTimeChange =
                viewModel::
                    updateDailyEndTime,

            onMemoChange =
                viewModel::
                    updateMemo,

            onSubmit =
                viewModel::
                    submitAssignment,

            onDismiss =
                viewModel::
                    closeAssignment,
        )
    }

    if (
        uiState.isCompletionDialogOpen
    ) {
        GuardianCareCompletionDialog(
            assignment =
                uiState
                    .completionTarget,

            rating =
                uiState
                    .completionRating,

            comment =
                uiState
                    .completionComment,

            isSubmitting =
                uiState
                    .isCompletingAssignment,

            errorMessage =
                uiState
                    .completionErrorMessage,

            onRatingSelect =
                viewModel::
                    selectCompletionRating,

            onCommentChange =
                viewModel::
                    updateCompletionComment,

            onSubmit =
                viewModel::
                    submitCompletion,

            onDismiss =
                viewModel::
                    closeCompletion,
        )
    }

    if (
        uiState
            .isCompletedHistoryDialogOpen
    ) {
        GuardianCompletedCareHistoryDialog(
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
                viewModel::
                    closeCompletedHistory,
        )
    }
}

@Composable
private fun CaregiverListContent(
    uiState:
        GuardianCaregiversUiState,

    onDetailClick:
        (String) -> Unit,

    onAssignClick:
        (String) -> Unit,

    onCancelAssignment:
        (String) -> Unit,

    onCompleteAssignment:
        (String) -> Unit,

    onCompletedHistory:
        (String) -> Unit,

    onReloadAssignments:
        () -> Unit,

    modifier:
        Modifier = Modifier,
) {
    LazyColumn(
        modifier =
            modifier
                .fillMaxSize()
                .padding(
                    horizontal = 20.dp,
                    vertical = 16.dp,
                ),

        verticalArrangement =
            Arrangement.spacedBy(
                14.dp,
            ),
    ) {
        item {
            Text(
                text =
                    "신청 가능한 간병인의 경력, 서비스, 지역, 시급과 실제 보호자 리뷰를 확인할 수 있습니다.",

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )
        }

        uiState.assignmentSuccessMessage
            ?.let {
                message ->

                item {
                    Text(
                        text =
                            message,

                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,

                        fontWeight =
                            FontWeight.SemiBold,
                    )
                }
            }

        if (
            uiState.caregivers
                .isEmpty()
        ) {
            item {
                CareOutlinedCard(
                    modifier =
                        Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text =
                            "현재 신청 가능한 간병인이 없습니다.",

                        modifier =
                            Modifier.padding(
                                20.dp,
                            ),
                    )
                }
            }
        } else {
            items(
                items =
                    uiState.caregivers,

                key = {
                    it.id
                },
            ) {
                caregiver ->

                CaregiverListCard(
                    caregiver =
                        caregiver,

                    onDetailClick = {
                        onDetailClick(
                            caregiver.id,
                        )
                    },

                    onAssignClick = {
                        onAssignClick(
                            caregiver.id,
                        )
                    },
                )
            }
        }

        item {
            HorizontalDivider(
                modifier =
                    Modifier.padding(
                        vertical = 8.dp,
                    ),
            )
        }

        item {
            Text(
                text =
                    "배정 요청 현황",

                style =
                    MaterialTheme
                        .typography
                        .titleLarge,

                fontWeight =
                    FontWeight.Bold,
            )
        }

        uiState.assignmentActionMessage
            ?.let {
                message ->

                item {
                    Text(
                        text =
                            message,

                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,
                    )
                }
            }

        item {
            OutlinedButton(
                onClick =
                    onReloadAssignments,

                modifier =
                    Modifier.fillMaxWidth(),

                enabled =
                    !uiState
                        .isAssignmentsLoading &&
                        uiState
                            .cancellingAssignmentId ==
                        null,
            ) {
                Text(
                    "배정 현황 새로고침",
                )
            }
        }

        when {
            uiState.isAssignmentsLoading -> {
                item {
                    Column(
                        verticalArrangement =
                            Arrangement.spacedBy(
                                8.dp,
                            ),
                    ) {
                        CircularProgressIndicator()

                        Text(
                            text =
                                "배정 현황을 불러오는 중입니다.",
                        )
                    }
                }
            }

            uiState.assignmentListErrorMessage !=
                null -> {
                item {
                    Text(
                        text =
                            uiState
                                .assignmentListErrorMessage,

                        color =
                            MaterialTheme
                                .colorScheme
                                .error,
                    )
                }
            }

            uiState.assignments.isEmpty() -> {
                item {
                    CareOutlinedCard(
                        modifier =
                            Modifier.fillMaxWidth(),
                    ) {
                        Text(
                            text =
                                "아직 배정 내역이 없습니다.",

                            modifier =
                                Modifier.padding(
                                    20.dp,
                                ),
                        )
                    }
                }
            }

            else -> {
                items(
                    items =
                        uiState.assignments,

                    key = {
                        it.id
                    },
                ) {
                    assignment ->

                    GuardianAssignmentStatusCard(
                        assignment =
                            assignment,

                        isCancelling =
                            uiState
                                .cancellingAssignmentId ==
                                assignment.id,

                        onCancel = {
                            onCancelAssignment(
                                assignment.id,
                            )
                        },

                        onComplete = {
                            onCompleteAssignment(
                                assignment.id,
                            )
                        },

                        onHistory = {
                            onCompletedHistory(
                                assignment.id,
                            )
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun CaregiverListCard(
    caregiver:
        GuardianAvailableCaregiver,

    onDetailClick:
        () -> Unit,

    onAssignClick:
        () -> Unit,
) {
    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    18.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
        ) {
            Text(
                text =
                    caregiver.name,

                style =
                    MaterialTheme
                        .typography
                        .titleLarge,

                fontWeight =
                    FontWeight.Bold,
            )

            Text(
                text =
                    "경력 ${caregiver.experienceYears}년",
            )

            Text(
                text =
                    "서비스: ${
                        caregiver.services
                            .displayList()
                    }",
            )

            Text(
                text =
                    "활동 지역: ${
                        caregiver.serviceRegions
                            .displayList()
                    }",
            )

            Text(
                text =
                    "기본 시급: ${
                        caregiver.baseHourlyRate
                            .toWonText()
                    }",
                fontWeight =
                    FontWeight.SemiBold,
            )

            Text(
                text =
                    if (
                        caregiver.reviewCount >
                        0
                    ) {
                        "★ ${caregiver.rating.toOneDecimalRating()} · 리뷰 ${caregiver.reviewCount}개"
                    } else {
                        "등록된 리뷰 없음"
                    },
            )

            OutlinedButton(
                onClick =
                    onDetailClick,
                modifier =
                     Modifier.fillMaxWidth(),
            ) {
                Text(
                    "상세 및 리뷰",
                )
            }

            Button(
                onClick =
                    onAssignClick,

                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text(
                    "배정 요청",
                )
            }
        }
    }
}

@Composable
private fun GuardianAssignmentStatusCard(
    assignment:
        GuardianCaregiverAssignment,

    isCancelling:
        Boolean,

    onCancel:
        () -> Unit,

    onComplete:
        () -> Unit,

    onHistory:
        () -> Unit,
) {
    CareOutlinedCard(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    18.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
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

            Text(
                text =
                    "간병인: ${assignment.caregiverName}",
            )

            Text(
                text =
                    "상태: ${assignment.displayStatus}",

                fontWeight =
                    FontWeight.SemiBold,
            )

            Text(
                text =
                    "배정 기간: ${assignment.startDate} ~ ${assignment.endDate}",
            )

            if (
                assignment.workDays
                    .isNotEmpty()
            ) {
                Text(
                    text =
                        "예정 근무 요일: ${assignment.workDays.toWorkDayLabel()}",
                )
            }

            if (
                assignment.dailyStartTime !=
                    null &&
                assignment.dailyEndTime !=
                    null
            ) {
                Text(
                    text =
                        "예정 근무 시간: ${assignment.dailyStartTime.toShortTime()} ~ ${assignment.dailyEndTime.toShortTime()}",
                )
            }

            Text(
                text =
                    "시급: ${
                        assignment.hourlyRate
                            ?.toWonText()
                            ?: "-"
                    }",
            )

            assignment.memo
                ?.let {
                    memo ->

                    Text(
                        text =
                            "메모: ${memo}",
                    )
                }

            if (
                assignment.status ==
                    "ACTIVE" &&
                assignment
                    .caregiverCompletionRequestedAt !=
                null
            ) {
                Text(
                    text =
                        "간병인이 돌봄 완료를 요청했습니다. 보호자 확인이 필요합니다.",

                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,

                    fontWeight =
                        FontWeight.SemiBold,
                )
            }

            when {
                assignment
                    .canCompleteOnGuardianUi -> {

                    Button(
                        onClick =
                            onComplete,

                        modifier =
                            Modifier.fillMaxWidth(),
                    ) {
                        Text(
                            "돌봄 완료",
                        )
                    }

                    Text(
                        text =
                            "별점과 후기를 작성하면 돌봄 완료가 최종 확정됩니다.",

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

                assignment
                    .canCancelOnGuardianUi -> {

                    OutlinedButton(
                        onClick =
                            onCancel,

                        modifier =
                            Modifier.fillMaxWidth(),

                        enabled =
                            !isCancelling,
                    ) {
                        if (
                            isCancelling
                        ) {
                            CircularProgressIndicator()
                        } else {
                            Text(
                                "요청 취소",
                            )
                        }
                    }
                }

                assignment.status ==
                    "COMPLETED" -> {

                    Text(
                        text =
                            "돌봄이 완료되었습니다.",

                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,

                        fontWeight =
                            FontWeight.SemiBold,
                    )

                    OutlinedButton(
                        onClick =
                            onHistory,

                        modifier =
                            Modifier.fillMaxWidth(),
                    ) {
                        Text(
                            "완료 기록 보기",
                        )
                    }
                }

                else -> {
                    Text(
                        text =
                            "현재 상태에서는 보호자가 처리할 수 있는 작업이 없습니다.",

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
}

@Composable
private fun GuardianCareCompletionDialog(
    assignment:
        GuardianCaregiverAssignment?,
    rating:
        Int,
    comment:
        String,
    isSubmitting:
        Boolean,
    errorMessage:
        String?,
    onRatingSelect:
        (Int) -> Unit,
    onCommentChange:
        (String) -> Unit,
    onSubmit:
        () -> Unit,
    onDismiss:
        () -> Unit,
) {
    if (
        assignment ==
        null
    ) {
        return
    }

    AlertDialog(
        onDismissRequest = {
            if (
                !isSubmitting
            ) {
                onDismiss()
            }
        },

        containerColor =
            MaterialTheme
                .colorScheme
                .surface,

        tonalElevation =
            0.dp,

        title = {
            Column(
                verticalArrangement =
                    Arrangement.spacedBy(
                        4.dp,
                    ),
            ) {
                Text(
                    text =
                        "돌봄 완료",

                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,

                    style =
                        MaterialTheme
                            .typography
                            .bodyMedium,

                    fontWeight =
                        FontWeight.SemiBold,
                )

                Text(
                    text =
                        "간병인 리뷰 작성",

                    fontWeight =
                        FontWeight.Bold,
                )
            }
        },

        text = {
            Column(
                verticalArrangement =
                    Arrangement.spacedBy(
                        16.dp,
                    ),
            ) {
                Text(
                    text =
                        "${assignment.caregiverName} 간병인의 돌봄을 평가해 주세요.",
                )

                Column(
                    verticalArrangement =
                        Arrangement.spacedBy(
                            6.dp,
                        ),
                ) {
                    Text(
                        text =
                            "별점 *",

                        fontWeight =
                            FontWeight.SemiBold,
                    )

                    Row {
                        (
                            1..5
                        ).forEach {
                            score ->

                            TextButton(
                                onClick = {
                                    onRatingSelect(
                                        score,
                                    )
                                },

                                enabled =
                                    !isSubmitting,
                            ) {
                                Text(
                                    text =
                                        if (
                                            score <=
                                            rating
                                        ) {
                                            "★"
                                        } else {
                                            "☆"
                                        },

                                    style =
                                        MaterialTheme
                                            .typography
                                            .titleLarge,
                                )
                            }
                        }
                    }

                    if (
                        rating >
                        0
                    ) {
                        Text(
                            text =
                                "${rating}점",

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .primary,

                            fontWeight =
                                FontWeight.SemiBold,
                        )
                    }
                }

                OutlinedTextField(
                    value =
                        comment,

                    onValueChange =
                        onCommentChange,

                    modifier =
                        Modifier.fillMaxWidth(),

                    label = {
                        Text(
                            "후기 (선택)",
                        )
                    },

                    placeholder = {
                        Text(
                            "간병인의 돌봄에 대한 후기를 작성해 주세요.",
                        )
                    },

                    supportingText = {
                        Text(
                            text =
                                "${comment.length}/1000",
                        )
                    },

                    enabled =
                        !isSubmitting,

                    minLines =
                        4,

                    maxLines =
                        6,
                )

                errorMessage
                    ?.let {
                        message ->

                        Text(
                            text =
                                message,

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .error,

                            fontWeight =
                                FontWeight.SemiBold,
                        )
                    }
            }
        },

        confirmButton = {
            CareDialogActions(
                primaryLabel =
                    "돌봄 완료",

                onPrimaryClick =
                    onSubmit,

                secondaryLabel =
                    "취소",

                onSecondaryClick =
                    onDismiss,

                primaryEnabled =
                    rating in
                        1..5 &&
                        !isSubmitting,

                secondaryEnabled =
                    !isSubmitting,

                isPrimaryLoading =
                    isSubmitting,
            )
        },

        dismissButton = {},
    )
}

@Composable
private fun GuardianCompletedCareHistoryDialog(
    history:
        GuardianCompletedCareHistory?,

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

        containerColor =
            MaterialTheme
                .colorScheme
                .surface,

        tonalElevation =
            0.dp,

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
                        modifier =
                            Modifier.heightIn(
                                max =
                                    560.dp,
                            ),

                        verticalArrangement =
                            Arrangement.spacedBy(
                                12.dp,
                            ),
                    ) {
                        item {
                            CareOutlinedCard(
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
                                            "담당 간병인: ${history.caregiverName}",
                                    )

                                    Text(
                                        text =
                                            "배정 기간: ${history.startDate} ~ ${history.endDate}",
                                    )

                                    Text(
                                        text =
                                            "완료일: ${history.completedAt.toCompletedHistoryDateTime()}",
                                    )

                                    Text(
                                        text =
                                            "돌봄 기록: ${history.careRecords.size}건",
                                    )

                                    history.hourlyRate
                                        ?.let {
                                            rate ->

                                            Text(
                                                text =
                                                    "시급: ${rate.toWonText()}",
                                            )
                                        }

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
                            CareOutlinedCard(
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
                                                review.createdAt
                                                    .toCompletedHistoryDateTime(),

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

                                CompletedCareRecordCard(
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
private fun CompletedCareRecordCard(
    record:
        GuardianCompletedCareRecord,
) {
    CareOutlinedCard(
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

            CompletedHistoryJsonSection(
                title =
                    "체크리스트",

                value =
                    record.checklist,
            )

            CompletedHistoryJsonSection(
                title =
                    "스케줄 체크리스트",

                value =
                    record.scheduleChecklist,
            )

            CompletedHistoryJsonSection(
                title =
                    "관찰",

                value =
                    record.observation,
            )

            CompletedHistoryJsonSection(
                title =
                    "식사 · 영양",

                value =
                    record.meals,
            )

            CompletedHistoryJsonSection(
                title =
                    "배변 · 수면",

                value =
                    record.bowelSleep,
            )

            CompletedHistoryJsonSection(
                title =
                    "인수인계",

                value =
                    record.handover,
            )
        }
    }
}

@Composable
private fun CompletedHistoryJsonSection(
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
                            "${key.toCompletedHistoryLabel()}: ${item.toCompletedHistoryText()}",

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
private fun CaregiverDetailDialog(
    caregiver:
        GuardianAvailableCaregiver?,

    reviews:
        GuardianCaregiverReviews?,

    isLoading:
        Boolean,

    detailErrorMessage:
        String?,

    reviewErrorMessage:
        String?,

    onDismiss:
        () -> Unit,
) {
    AlertDialog(
        onDismissRequest = {
            if (!isLoading) {
                onDismiss()
            }
        },

        containerColor =
            MaterialTheme
                .colorScheme
                .surface,

        tonalElevation =
            0.dp,

        title = {
            Text(
                text =
                    caregiver
                        ?.name
                        ?: "간병인 상세",
            )
        },

        text = {
            LazyColumn(
                modifier =
                    Modifier.heightIn(
                        max = 560.dp,
                    ),

                verticalArrangement =
                    Arrangement.spacedBy(
                        12.dp,
                    ),
            ) {
                if (
                    isLoading &&
                    caregiver == null
                ) {
                    item {
                        CircularProgressIndicator()

                        Text(
                            text =
                                "간병인 상세 정보를 불러오는 중입니다.",
                            modifier =
                                Modifier.padding(
                                    top = 8.dp,
                                ),
                        )
                    }
                }

                if (
                    detailErrorMessage !=
                    null
                ) {
                    item {
                        Text(
                            text =
                                detailErrorMessage,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .error,
                        )
                    }
                }

                if (
                    caregiver != null
                ) {
                    item {
                        CaregiverProfileSection(
                            caregiver =
                                caregiver,
                        )
                    }

                    item {
                        HorizontalDivider()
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

                    if (
                        isLoading &&
                        reviews == null
                    ) {
                        item {
                            CircularProgressIndicator()
                        }
                    }

                    if (
                        reviewErrorMessage !=
                        null
                    ) {
                        item {
                            Text(
                                text =
                                    reviewErrorMessage,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .error,
                            )
                        }
                    }

                    if (
                        reviews != null
                    ) {
                        item {
                            ReviewSummarySection(
                                reviews =
                                    reviews,
                            )
                        }

                        if (
                            reviews.reviews
                                .isEmpty()
                        ) {
                            item {
                                Text(
                                    text =
                                        "아직 작성된 리뷰가 없습니다.",

                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .onSurfaceVariant,
                                )
                            }
                        } else {
                            items(
                                items =
                                    reviews.reviews,

                                key = {
                                    it.id
                                },
                            ) {
                                review ->

                                CareOutlinedCard(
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
                                                6.dp,
                                            ),
                                    ) {
                                        Text(
                                            text =
                                                "★".repeat(
                                                    review.rating,
                                                ),

                                            fontWeight =
                                                FontWeight.Bold,
                                        )

                                        Text(
                                            text =
                                                review.comment
                                                    ?: "작성된 후기가 없습니다.",
                                        )

                                        Text(
                                            text =
                                                review.createdAt,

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
                    }
                }
            }
        },

        confirmButton = {
            TextButton(
                onClick =
                    onDismiss,

                enabled =
                    !isLoading,
            ) {
                Text(
                    "닫기",
                )
            }
        },
    )
}

@Composable
private fun CaregiverProfileSection(
    caregiver:
        GuardianAvailableCaregiver,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                8.dp,
            ),
    ) {
        Text(
            text =
                caregiver.introduction
                    .ifBlank {
                        "등록된 자기소개가 없습니다."
                    },
        )

        Text(
            text =
                "경력: ${caregiver.experienceYears}년",
        )

        Text(
            text =
                "성별: ${
                    caregiver
                        .gender
                        .toGuardianPatientGenderLabel()
                }",
        )

        Text(
            text =
                "서비스: ${
                    caregiver.services
                        .displayList()
                }",
        )

        Text(
            text =
                "활동 지역: ${
                    caregiver.serviceRegions
                        .displayList()
                }",
        )

        Text(
            text =
                "언어: ${
                    caregiver.languages
                        .displayList()
                }",
        )

        Text(
            text =
                "자격증: ${
                    caregiver.certifications
                        .displayList()
                }",
        )

        Text(
            text =
                "선호 근무형태: ${
                    caregiver.preferredWorkTypes
                        .displayList()
                }",
        )

        Text(
            text =
                "기본 시급: ${
                    caregiver.baseHourlyRate
                        .toWonText()
                }",
            fontWeight =
                FontWeight.Bold,
        )
    }
}

@Composable
private fun ReviewSummarySection(
    reviews:
        GuardianCaregiverReviews,
) {
    Column(
        verticalArrangement =
            Arrangement.spacedBy(
                6.dp,
            ),
    ) {
        Text(
            text =
                if (
                    reviews.reviewCount >
                    0
                ) {
                    "평균 ★ ${reviews.averageRating.toOneDecimalRating()} · 총 ${reviews.reviewCount}개"
                } else {
                    "아직 등록된 리뷰가 없습니다."
                },

            fontWeight =
                FontWeight.Bold,
        )

        if (
            reviews.ratingCounts
                .isNotEmpty()
        ) {
            reviews.ratingCounts
                .forEach {
                    row ->

                    Text(
                        text =
                            "${row.rating}점 · ${row.count}개",
                    )
                }
        }
    }
}

private fun String?.toOneDecimalRating():
    String {

    val value =
        this
            ?.toDoubleOrNull()
            ?: return "-"

    return String.format(
        Locale.KOREA,
        "%.1f",
        value,
    )
}

private fun List<String>
    .displayList():
    String {

    return if (
        isEmpty()
    ) {
        "-"
    } else {
        joinToString(
            separator = ", ",
        )
    }
}

private fun String.toWonText():
    String {

    val amount =
        toDoubleOrNull()

    return if (
        amount == null
    ) {
        "${this}원"
    } else {
        "%,.0f원".format(
            amount,
        )
    }
}

private fun List<String>
    .toWorkDayLabel():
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

private fun String.toShortTime():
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

private fun String.toCompletedHistoryLabel():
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
    .toCompletedHistoryText():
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
                    it.toCompletedHistoryText()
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

                    "${key.toCompletedHistoryLabel()}: ${value.toCompletedHistoryText()}"
                }
            }

        else ->
            toString()
    }
}

private fun String?.toCompletedHistoryDateTime():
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