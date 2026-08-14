package com.domandev.kscp.feature.guardiancaregiver

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp

@Composable
fun GuardianCaregiverAssignmentDialog(
    uiState:
        GuardianCaregiversUiState,

    onPatientSelect:
        (String) -> Unit,

    onHourlyRateChange:
        (String) -> Unit,

    onStartDateChange:
        (String) -> Unit,

    onEndDateChange:
        (String) -> Unit,

    onWorkDayToggle:
        (String) -> Unit,

    onDailyStartTimeChange:
        (String) -> Unit,

    onDailyEndTimeChange:
        (String) -> Unit,

    onMemoChange:
        (String) -> Unit,

    onSubmit:
        () -> Unit,

    onDismiss:
        () -> Unit,
) {
    val caregiver =
        uiState.assignmentCaregiver

    val workDayOptions =
        listOf(
            "MON" to "월",
            "TUE" to "화",
            "WED" to "수",
            "THU" to "목",
            "FRI" to "금",
            "SAT" to "토",
            "SUN" to "일",
        )

    AlertDialog(
        onDismissRequest = {
            if (
                !uiState
                    .isSubmittingAssignment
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
            Text(
                text =
                    if (
                        caregiver != null
                    ) {
                        "${caregiver.name} 간병인 배정 요청"
                    } else {
                        "간병인 배정 요청"
                    },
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
                        14.dp,
                    ),
            ) {
                if (
                    uiState
                        .isAssignmentDataLoading
                ) {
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
                                    "환자와 승인된 AI 케어 스케줄을 불러오는 중입니다.",
                            )
                        }
                    }

                    return@LazyColumn
                }

                uiState
                    .assignmentErrorMessage
                    ?.let {
                        message ->

                        item {
                            Text(
                                text =
                                    message,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .error,
                            )
                        }
                    }

                if (
                    uiState
                        .assignmentPatients
                        .isEmpty()
                ) {
                    item {
                        Text(
                            text =
                                "등록된 환자가 없습니다. 환자를 먼저 등록해 주세요.",

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        )
                    }
                } else {
                    item {
                        Text(
                            text =
                                "환자 선택 *",

                            fontWeight =
                                FontWeight.Bold,
                        )
                    }

                    item {
                        LazyRow(
                            horizontalArrangement =
                                Arrangement.spacedBy(
                                    8.dp,
                                ),
                        ) {
                            items(
                                items =
                                    uiState
                                        .assignmentPatients,

                                key = {
                                    it.id
                                },
                            ) {
                                patient ->

                                FilterChip(
                                    selected =
                                        uiState
                                            .selectedPatientId ==
                                            patient.id,

                                    onClick = {
                                        onPatientSelect(
                                            patient.id,
                                        )
                                    },

                                    label = {
                                        Text(
                                            patient.name,
                                        )
                                    },

                                    enabled =
                                        !uiState
                                            .isSubmittingAssignment,
                                )
                            }
                        }
                    }

                    uiState.selectedPatient
                        ?.let {
                            patient ->

                            item {
                                val schedule =
                                    uiState
                                        .latestApprovedSchedule

                                if (
                                    schedule != null
                                ) {
                                    Text(
                                        text =
                                            "최신 최종 승인 AI 스케줄 ${schedule.versionLabel}을 기준으로 배정 요청합니다.",

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .primary,

                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )
                                } else {
                                    Text(
                                        text =
                                            "${patient.name} 환자는 최종 승인된 AI 케어 스케줄이 없어 배정 요청을 생성할 수 없습니다.",

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .error,

                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )
                                }
                            }
                        }
                }

                item {
                    OutlinedTextField(
                        value =
                            uiState.hourlyRate,

                        onValueChange =
                            onHourlyRateChange,

                        modifier =
                            Modifier.fillMaxWidth(),

                        label = {
                            Text(
                                "요청 시급(원) *",
                            )
                        },

                        placeholder = {
                            Text(
                                "예: 20000",
                            )
                        },

                        keyboardOptions =
                            KeyboardOptions(
                                keyboardType =
                                    KeyboardType.Decimal,
                            ),

                        enabled =
                            !uiState
                                .isSubmittingAssignment,

                        singleLine =
                            true,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            uiState.startDate,

                        onValueChange =
                            onStartDateChange,

                        modifier =
                            Modifier.fillMaxWidth(),

                        label = {
                            Text(
                                "배정 시작일 *",
                            )
                        },

                        placeholder = {
                            Text(
                                "YYYY-MM-DD",
                            )
                        },

                        enabled =
                            !uiState
                                .isSubmittingAssignment,

                        singleLine =
                            true,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            uiState.endDate,

                        onValueChange =
                            onEndDateChange,

                        modifier =
                            Modifier.fillMaxWidth(),

                        label = {
                            Text(
                                "배정 종료일 *",
                            )
                        },

                        placeholder = {
                            Text(
                                "YYYY-MM-DD",
                            )
                        },

                        enabled =
                            !uiState
                                .isSubmittingAssignment,

                        singleLine =
                            true,
                    )
                }

                item {
                    Text(
                        text =
                            "예정 근무 조건",

                        fontWeight =
                            FontWeight.Bold,
                    )

                    Text(
                        text =
                            "근무 요일과 하루 시작·종료 시간은 선택 입력입니다.",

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

                item {
                    LazyRow(
                        horizontalArrangement =
                            Arrangement.spacedBy(
                                8.dp,
                            ),
                    ) {
                        items(
                            items =
                                workDayOptions,

                            key = {
                                option ->

                                option.first
                            },
                        ) {
                            option ->

                            FilterChip(
                                selected =
                                    uiState.workDays
                                        .contains(
                                            option.first,
                                        ),

                                onClick = {
                                    onWorkDayToggle(
                                        option.first,
                                    )
                                },

                                label = {
                                    Text(
                                        option.second,
                                    )
                                },

                                enabled =
                                    !uiState
                                        .isSubmittingAssignment,
                            )
                        }
                    }
                }

                item {
                    OutlinedTextField(
                        value =
                            uiState.dailyStartTime,

                        onValueChange =
                            onDailyStartTimeChange,

                        modifier =
                            Modifier.fillMaxWidth(),

                        label = {
                            Text(
                                "예정 근무 시작 시간",
                            )
                        },

                        placeholder = {
                            Text(
                                "예: 09:00",
                            )
                        },

                        enabled =
                            !uiState
                                .isSubmittingAssignment,

                        singleLine =
                            true,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            uiState.dailyEndTime,

                        onValueChange =
                            onDailyEndTimeChange,

                        modifier =
                            Modifier.fillMaxWidth(),

                        label = {
                            Text(
                                "예정 근무 종료 시간",
                            )
                        },

                        placeholder = {
                            Text(
                                "예: 18:00",
                            )
                        },

                        enabled =
                            !uiState
                                .isSubmittingAssignment,

                        singleLine =
                            true,
                    )
                }

                item {
                    OutlinedTextField(
                        value =
                            uiState.memo,

                        onValueChange =
                            onMemoChange,

                        modifier =
                            Modifier.fillMaxWidth(),

                        label = {
                            Text(
                                "전달 메모",
                            )
                        },

                        placeholder = {
                            Text(
                                "간병인에게 전달할 내용을 입력해 주세요.",
                            )
                        },

                        enabled =
                            !uiState
                                .isSubmittingAssignment,

                        minLines =
                            2,

                        maxLines =
                            4,
                    )
                }

                if (
                    uiState
                        .showAssignmentValidation
                ) {
                    uiState
                        .assignmentValidationMessage
                        ?.let {
                            message ->

                            item {
                                Text(
                                    text =
                                        message,

                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .error,

                                    modifier =
                                        Modifier.padding(
                                            top = 4.dp,
                                        ),
                                )
                            }
                        }
                }
            }
        },

        confirmButton = {
            Button(
                onClick =
                    onSubmit,

                enabled =
                    !uiState
                        .isAssignmentDataLoading &&
                        !uiState
                            .isSubmittingAssignment,
            ) {
                if (
                    uiState
                        .isSubmittingAssignment
                ) {
                    CircularProgressIndicator()
                } else {
                    Text(
                        "배정 요청",
                    )
                }
            }
        },

        dismissButton = {
            TextButton(
                onClick =
                    onDismiss,

                enabled =
                    !uiState
                        .isSubmittingAssignment,
            ) {
                Text(
                    "취소",
                )
            }
        },
    )
}