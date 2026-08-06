package com.domandev.kscp.feature.assignment

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material3.Surface
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverScheduleDay
import com.domandev.kscp.data.repository.CaregiverScheduleTask

@Composable
fun CaregiverAssignmentScheduleDialog(
    assignment:
        CaregiverAssignment,
    assignmentRepository:
        CaregiverAssignmentRepository,
    onDismiss: () -> Unit,
) {
    val scheduleViewModel:
        CaregiverAssignmentScheduleViewModel =
        viewModel(
            key =
                "assignment-schedule-${assignment.id}",
            factory =
                CaregiverAssignmentScheduleViewModel
                    .Factory(
                        assignmentRepository =
                            assignmentRepository,
                        assignmentId =
                            assignment.id,
                    ),
        )

    val uiState =
        scheduleViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    AlertDialog(
        onDismissRequest =
            onDismiss,
        title = {
            Text(
                text =
                    "${assignment.patientName} 환자 케어 일정",
            )
        },
        text = {
            Column(
                modifier =
                    Modifier.verticalScroll(
                        rememberScrollState(),
                    ),
            ) {
                when {
                    uiState.isLoading -> {
                        Row(
                            modifier =
                                Modifier
                                    .fillMaxWidth()
                                    .padding(
                                        vertical =
                                            32.dp,
                                    ),
                            horizontalArrangement =
                                Arrangement.Center,
                            verticalAlignment =
                                Alignment.CenterVertically,
                        ) {
                            CircularProgressIndicator()

                            Text(
                                text =
                                    "일정을 불러오는 중입니다.",
                                modifier =
                                    Modifier.padding(
                                        start = 12.dp,
                                    ),
                            )
                        }
                    }

                    uiState.errorMessage != null -> {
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

                        Button(
                            onClick =
                                scheduleViewModel::
                                    loadSchedule,
                            modifier =
                                Modifier
                                    .fillMaxWidth(),
                        ) {
                            Text("다시 시도")
                        }
                    }

                    uiState.schedule != null -> {
                        val schedule =
                            uiState.schedule

                        Text(
                            text =
                                "${schedule.startDate} ~ ${schedule.endDate}",
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(
                                    6.dp,
                                ),
                        )

                        Text(
                            text =
                                "요일을 선택하면 상세 돌봄 일정을 확인할 수 있습니다.",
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
                                Modifier.height(
                                    16.dp,
                                ),
                        )

                        if (
                            schedule.days.isEmpty()
                        ) {
                            Text(
                                text =
                                    "등록된 주간 케어 항목이 없습니다.",
                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )
                        } else {
                            schedule.days
                                .forEachIndexed {
                                        index,
                                        day,
                                    ->

                                    ScheduleDaySection(
                                        day = day,
                                    )

                                    if (
                                        index <
                                        schedule
                                            .days
                                            .lastIndex
                                    ) {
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
            }
        },
        confirmButton = {
            TextButton(
                onClick = onDismiss,
            ) {
                Text("닫기")
            }
        },
    )
}

@Composable
private fun ScheduleDaySection(
    day: CaregiverScheduleDay,
) {
    var isExpanded by
        rememberSaveable(
            day.day,
        ) {
            mutableStateOf(false)
        }

    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.fillMaxWidth(),
        ) {
            Surface(
                onClick = {
                    isExpanded =
                        !isExpanded
                },
                color =
                    MaterialTheme
                        .colorScheme
                        .surfaceVariant,
            ) {
                Row(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .padding(
                                horizontal =
                                    16.dp,
                                vertical =
                                    15.dp,
                            ),
                    horizontalArrangement =
                        Arrangement
                            .SpaceBetween,
                    verticalAlignment =
                        Alignment
                            .CenterVertically,
                ) {
                    Column {
                        Text(
                            text = day.day,
                            style =
                                MaterialTheme
                                    .typography
                                    .titleMedium,
                            fontWeight =
                                FontWeight.Bold,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(
                                    3.dp,
                                ),
                        )

                        Text(
                            text =
                                "일정 ${day.tasks.size}개",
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

                    Surface(
                        shape =
                            MaterialTheme
                                .shapes
                                .large,
                        color =
                            MaterialTheme
                                .colorScheme
                                .surface,
                    ) {
                        Text(
                            text =
                                if (isExpanded) {
                                    "▲"
                                } else {
                                    "▼"
                                },
                            modifier =
                                Modifier.padding(
                                    horizontal =
                                        13.dp,
                                    vertical =
                                        9.dp,
                                ),
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .primary,
                            fontWeight =
                                FontWeight.Bold,
                        )
                    }
                }
            }

            if (isExpanded) {
                HorizontalDivider()

                Column(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                ) {
                    if (
                        day.tasks.isEmpty()
                    ) {
                        Text(
                            text =
                                "등록된 일정이 없습니다.",
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        )
                    } else {
                        day.tasks
                            .forEachIndexed {
                                    index,
                                    task,
                                ->

                                ScheduleTaskCard(
                                    task = task,
                                )

                                if (
                                    index <
                                    day.tasks
                                        .lastIndex
                                ) {
                                    Spacer(
                                        modifier =
                                            Modifier
                                                .height(
                                                    10.dp,
                                                ),
                                    )
                                }
                            }
                    }
                }
            }
        }
    }
}

@Composable
private fun ScheduleTaskCard(
    task: CaregiverScheduleTask,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(14.dp),
        ) {
            Text(
                text = task.time,
                color =
                    MaterialTheme
                        .colorScheme
                        .primary,
                fontWeight =
                    FontWeight.Bold,
            )

            Spacer(
                modifier =
                    Modifier.height(4.dp),
            )

            Text(
                text = task.title,
                style =
                    MaterialTheme
                        .typography
                        .titleSmall,
                fontWeight =
                    FontWeight.SemiBold,
            )

            task.category
                .takeIf {
                    it.isNotBlank()
                }
                ?.let {
                    Spacer(
                        modifier =
                            Modifier.height(
                                4.dp,
                            ),
                    )

                    Text(
                        text = "분류: $it",
                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                    )
                }

            task.detail
                .takeIf {
                    it.isNotBlank()
                }
                ?.let {
                    Spacer(
                        modifier =
                            Modifier.height(
                                8.dp,
                            ),
                    )

                    Text(
                        text = it,
                    )
                }

            task.reason
                .takeIf {
                    it.isNotBlank()
                }
                ?.let {
                    Spacer(
                        modifier =
                            Modifier.height(
                                8.dp,
                            ),
                    )

                    Text(
                        text = "이유: $it",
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

            task.priority
                .takeIf {
                    it.isNotBlank()
                }
                ?.let {
                    Spacer(
                        modifier =
                            Modifier.height(
                                6.dp,
                            ),
                    )

                    Text(
                        text = "우선순위: $it",
                        color =
                            MaterialTheme
                                .colorScheme
                                .secondary,
                        style =
                            MaterialTheme
                                .typography
                                .labelMedium,
                        fontWeight =
                            FontWeight.SemiBold,
                    )
                }
        }
    }
}