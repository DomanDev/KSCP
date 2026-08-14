package com.domandev.kscp.feature.home

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.material3.CardDefaults
import androidx.compose.ui.graphics.Color
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.style.TextAlign
import com.domandev.kscp.feature.guardianpatient.GuardianCareProgress
import com.domandev.kscp.feature.guardianpatient.toGuardianCareStatusLabel
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.GuardianPatientRepository
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.text.NumberFormat

@Composable
fun GuardianHomeScreen(
    user:
        UserDto,

    patientRepository:
        GuardianPatientRepository,

    caregiverRepository:
        GuardianCaregiverRepository,

    onNavigate:
        (String) -> Unit,

    onPatientDetail:
        (String) -> Unit,

    modifier:
        Modifier = Modifier,
) {
    val homeViewModel:
        GuardianHomeViewModel =
        viewModel(
            factory =
                GuardianHomeViewModel
                    .Factory(
                        patientRepository =
                            patientRepository,

                        caregiverRepository =
                            caregiverRepository,
                    ),
        )

    val uiState =
        homeViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    RoleDashboardContainer(
        title =
            "${user.name ?: "보호자"}님, 안녕하세요",

        description =
            "${todayLabel()} · 소중한 가족의 돌봄을 함께합니다.",

        centerHeader =
            true,

        isLoading =
            uiState.isLoading,

        warningMessage =
            uiState.warningMessage,

        errorMessage =
            uiState.errorMessage,

        onRetry =
            homeViewModel::
                loadDashboard,

        modifier =
            modifier,
    ) {
        DashboardMetricRow(
            first = {
                DashboardMetricCard(
                    title =
                        "등록 환자",

                    value =
                        if (
                            uiState.hasLoaded
                        ) {
                            "${uiState.registeredPatientCount}명"
                        } else {
                            "-"
                        },

                    description =
                        "등록된 보호 대상자",

                    onClick = {
                        onNavigate(
                            "patients",
                        )
                    },
                )
            },

            second = {
                DashboardMetricCard(
                    title =
                        "진행중 케어",

                    value =
                        if (
                            uiState.hasLoaded
                        ) {
                            "${uiState.inProgressCareCount}건"
                        } else {
                            "-"
                        },

                    description =
                        "수락·진행 중",

                    onClick = {
                        onNavigate(
                            "care-plan",
                        )
                    },
                )
            },
        )

        DashboardMetricRow(
            first = {
                DashboardMetricCard(
                    title =
                        "수락 대기",

                    value =
                        if (
                            uiState.hasLoaded
                        ) {
                            "${uiState.pendingAssignmentCount}건"
                        } else {
                            "-"
                        },

                    description =
                        if (
                            uiState.pendingAssignmentCount >
                            0
                        ) {
                            "확인 필요"
                        } else {
                            "대기 없음"
                        },

                    onClick = {
                        onNavigate(
                            "caregivers",
                        )
                    },
                )
            },

            second = {
                DashboardMetricCard(
                    title =
                        "총 청구액",

                    value =
                        if (
                            !uiState.hasBillingLoaded
                        ) {
                            "-"
                        } else {
                            uiState
                                .estimatedBillingAmount
                                .toWonText()
                        },

                    description =
                        when {
                            !uiState.hasBillingLoaded ->
                                "청구 정보를 불러오지 못했습니다."

                            uiState.unresolvedBillingCount >
                                0 ->
                                "자동 산정 예상액"

                            else ->
                                "자동 산정 예상액"
                        },

                    onClick = {
                        onNavigate(
                            "billing",
                        )
                    },
                )
            },
        )

        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        top =
                            8.dp,
                    ),

            horizontalArrangement =
                Arrangement.SpaceBetween,

            verticalAlignment =
                androidx.compose.ui.Alignment
                    .CenterVertically,
        ) {
            Text(
                text =
                    "내 환자 현황",

                style =
                    MaterialTheme
                        .typography
                        .titleMedium,

                fontWeight =
                    FontWeight.Bold,
            )

            TextButton(
                onClick = {
                    onNavigate(
                        "patients",
                    )
                },
            ) {
                Text(
                    text =
                        "전체 관리 ›",

                    fontWeight =
                        FontWeight.SemiBold,
                )
            }
        }

        if (
            uiState.patientSummaries
                .isEmpty()
        ) {
            DashboardEmptyCard(
                text =
                    "등록된 환자가 없습니다.",
            )
        } else {
            uiState.patientSummaries
                .forEach {
                    patient ->

                    Card(
                        modifier =
                            Modifier
                                .fillMaxWidth(),

                        shape =
                            RoundedCornerShape(
                                22.dp,
                            ),

                        colors =
                            CardDefaults.cardColors(
                                containerColor =
                                    Color.White,
                            ),

                        elevation =
                            CardDefaults.cardElevation(
                                defaultElevation =
                                    2.dp,
                            ),

                        border =
                            BorderStroke(
                                1.dp,

                                MaterialTheme
                                    .colorScheme
                                    .outlineVariant
                                    .copy(
                                        alpha =
                                            0.5f,
                                    ),
                            ),
                    ) {
                        Column(
                            modifier =
                                Modifier.padding(
                                    16.dp,
                                ),

                            verticalArrangement =
                                Arrangement.spacedBy(
                                    12.dp,
                                ),
                        ) {
                            Row(
                                modifier =
                                    Modifier
                                        .fillMaxWidth(),

                                horizontalArrangement =
                                    Arrangement
                                        .SpaceBetween,

                                verticalAlignment =
                                    androidx.compose.ui.Alignment
                                        .CenterVertically,
                            ) {
                                Column(
                                    modifier =
                                        Modifier.weight(
                                            1f,
                                        ),
                                ) {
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
                                            patient.status,

                                        style =
                                            MaterialTheme
                                                .typography
                                                .labelMedium,

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .primary,

                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )
                                }

                                OutlinedButton(
                                    onClick = {
                                        onPatientDetail(
                                            patient.id,
                                        )
                                    },

                                    shape =
                                        RoundedCornerShape(
                                            12.dp,
                                        ),
                                ) {
                                    Text(
                                        text =
                                            "상세보기",

                                        fontWeight =
                                            FontWeight.SemiBold,
                                    )
                                }
                            }

                            Text(
                                text =
                                    "${patient.age} · ${patient.gender} · ${patient.diagnosis}",

                                style =
                                    MaterialTheme
                                        .typography
                                        .bodySmall,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSurfaceVariant,
                            )

                            GuardianCareProgress(
                                status =
                                    patient.careStatus,
                            )

                            patient
                                .currentAssignment
                                ?.let {
                                    assignment ->

                                    Card(
                                        modifier =
                                            Modifier
                                                .fillMaxWidth()
                                                .heightIn(
                                                    min =
                                                        104.dp,
                                                ),

                                        shape =
                                            RoundedCornerShape(
                                                18.dp,
                                            ),

                                        colors =
                                            CardDefaults
                                                .cardColors(
                                                    containerColor =
                                                        Color.White,
                                                ),

                                        elevation =
                                            CardDefaults
                                                .cardElevation(
                                                    defaultElevation =
                                                        0.dp,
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
                                                Modifier
                                                    .fillMaxWidth()
                                                    .padding(
                                                        horizontal = 14.dp,
                                                        vertical = 12.dp,
                                                    ),

                                            verticalArrangement =
                                                Arrangement.spacedBy(
                                                    5.dp,
                                                ),
                                        ) {
                                            Row(
                                                modifier =
                                                    Modifier.fillMaxWidth(),

                                                horizontalArrangement =
                                                    Arrangement.SpaceBetween,

                                                verticalAlignment =
                                                    Alignment.CenterVertically,
                                            ) {
                                                Row(
                                                    modifier =
                                                        Modifier.weight(
                                                            1f,
                                                        ),

                                                    horizontalArrangement =
                                                        Arrangement.spacedBy(
                                                            8.dp,
                                                        ),

                                                    verticalAlignment =
                                                        Alignment.CenterVertically,
                                                ) {
                                                    Text(
                                                        text =
                                                            assignment
                                                                .caregiverName,

                                                        fontWeight =
                                                            FontWeight.Bold,
                                                    )

                                                    GuardianHomeAssignmentStatusBadge(
                                                        status =
                                                            assignment.status,

                                                        isCompletionRequested =
                                                            assignment
                                                                .caregiverCompletionRequestedAt !=
                                                                null,
                                                    )
                                                }

                                                OutlinedButton(
                                                    onClick = {
                                                        onNavigate(
                                                            "caregivers",
                                                        )
                                                    },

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

                                            Text(
                                                text =
                                                    assignment
                                                        .hourlyRate
                                                        .toHomeHourlyRateText(),

                                                style =
                                                    MaterialTheme
                                                        .typography
                                                        .bodySmall,

                                                color =
                                                    MaterialTheme
                                                        .colorScheme
                                                        .onSurfaceVariant,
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
                                                patient.pendingRequestCount >
                                                1
                                            ) {
                                                Text(
                                                    text =
                                                        "현재 수락 대기 요청 ${patient.pendingRequestCount}건",

                                                    style =
                                                        MaterialTheme
                                                            .typography
                                                            .labelSmall,

                                                    color =
                                                        MaterialTheme
                                                            .colorScheme
                                                            .tertiary,

                                                    fontWeight =
                                                        FontWeight.SemiBold,
                                                )
                                            }
                                        }
                                    }
                                }
                                ?: Card(
                                    modifier =
                                        Modifier
                                            .fillMaxWidth()
                                            .heightIn(
                                                min =
                                                    104.dp,
                                            ),

                                    shape =
                                        RoundedCornerShape(
                                            18.dp,
                                        ),

                                    colors =
                                        CardDefaults.cardColors(
                                            containerColor =
                                                Color.White,
                                        ),

                                    elevation =
                                        CardDefaults.cardElevation(
                                            defaultElevation =
                                                0.dp,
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
                                            Modifier
                                                .fillMaxWidth()
                                                .padding(
                                                    vertical =
                                                        14.dp,

                                                    horizontal =
                                                        16.dp,
                                                ),

                                        horizontalAlignment =
                                            Alignment.CenterHorizontally,

                                        verticalArrangement =
                                            Arrangement.spacedBy(
                                                8.dp,
                                            ),
                                    ) {
                                        Text(
                                            text =
                                                "현재 배정된 간병인이 없습니다.",

                                            style =
                                                MaterialTheme
                                                    .typography
                                                    .bodyMedium,

                                            color =
                                                MaterialTheme
                                                    .colorScheme
                                                    .onSurfaceVariant,
                                        )

                                        Button(
                                            onClick = {
                                                onNavigate(
                                                    "caregivers",
                                                )
                                            },

                                            shape =
                                                RoundedCornerShape(
                                                    12.dp,
                                                ),

                                            contentPadding =
                                                PaddingValues(
                                                    horizontal = 18.dp,
                                                    vertical = 8.dp,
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
                    }
                }
        }
    }
}

@Composable
fun CaregiverHomeScreen(
    user:
        UserDto,

    assignmentRepository:
        CaregiverAssignmentRepository,

    careRecordRepository:
        CaregiverCareRecordRepository,

    onNavigate:
        (String) -> Unit,

    modifier:
        Modifier = Modifier,
) {
    val homeViewModel:
        CaregiverHomeViewModel =
        viewModel(
            factory =
                CaregiverHomeViewModel
                    .Factory(
                        assignmentRepository =
                            assignmentRepository,

                        careRecordRepository =
                            careRecordRepository,
                    ),
        )

    val uiState =
        homeViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    RoleDashboardContainer(
        title =
            "${user.name ?: "간병인"}님, 안녕하세요",

        description =
            "${todayLabel()} · 오늘도 따뜻한 돌봄 부탁드립니다.",

        isLoading =
            uiState.isLoading,

        warningMessage =
            uiState.warningMessage,

        errorMessage =
            uiState.errorMessage,

        onRetry =
            homeViewModel::
                loadDashboard,

        modifier =
            modifier,
    ) {
        DashboardMetricRow(
            first = {
                DashboardMetricCard(
                    title =
                        "담당 환자",

                    value =
                        if (
                            uiState.hasLoaded
                        ) {
                            "${uiState.assignedPatientCount}명"
                        } else {
                            "-"
                        },

                    description =
                        "수락·진행 배정 기준",

                    onClick = {
                        onNavigate(
                            "requests",
                        )
                    },
                )
            },

            second = {
                DashboardMetricCard(
                    title =
                        "오늘 일정",

                    value =
                        if (
                            uiState.hasLoaded
                        ) {
                            "${uiState.todayTaskCount}개"
                        } else {
                            "-"
                        },

                    description =
                        "환자 ${uiState.todayPatientCount}명",

                    onClick = {
                        onNavigate(
                            "schedule",
                        )
                    },
                )
            },
        )

        DashboardMetricRow(
            first = {
                DashboardMetricCard(
                    title =
                        "체크리스트 완료율",

                    value =
                        if (
                            uiState.hasLoaded
                        ) {
                            "${uiState.checklistCompletionRate}%"
                        } else {
                            "-"
                        },

                    description =
                        if (
                            uiState.checklistTotalCount >
                            0
                        ) {
                            "오늘 ${uiState.checklistTotalCount}개 중 ${uiState.checklistCompletedCount}개"
                        } else {
                            "진행 중인 체크리스트 없음"
                        },

                    onClick = {
                        onNavigate(
                            "records",
                        )
                    },
                )
            },

            second = {
                DashboardMetricCard(
                    title =
                        "금주 근무시간",

                    value =
                        if (
                            uiState.hasLoaded
                        ) {
                            "${uiState.weeklyPlannedHours.toDisplayHour()}시간"
                        } else {
                            "-"
                        },

                    description =
                        "최종 승인 케어 계획 기준",

                    onClick = {
                        onNavigate(
                            "schedule",
                        )
                    },
                )
            },
        )

        Card(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .clickable {
                        onNavigate(
                            "requests",
                        )
                    },
            shape =
                RoundedCornerShape(
                    22.dp,
                ),
            colors =
                CardDefaults.cardColors(
                    containerColor =
                        Color.White,
                ),
            elevation =
                CardDefaults.cardElevation(
                    defaultElevation = 2.dp,
                ),
            border =
                BorderStroke(
                    1.dp,
                    MaterialTheme
                        .colorScheme
                        .outlineVariant
                        .copy(alpha = 0.5f),
                ),
        ) {
            Column(
                modifier =
                    Modifier.padding(
                        16.dp,
                    ),

                verticalArrangement =
                    Arrangement.spacedBy(
                        5.dp,
                    ),
            ) {
                Text(
                    text =
                        "받은 배정 요청",

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        if (
                            uiState.pendingRequestCount >
                            0
                        ) {
                            "수락 대기 ${uiState.pendingRequestCount}건이 있습니다."
                        } else {
                            "현재 수락 대기 중인 요청이 없습니다."
                        },

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )
            }
        }
    }
}

@Composable
private fun RoleDashboardContainer(
    title:
        String,

    description:
        String,

    centerHeader:
        Boolean = false,

    isLoading:
        Boolean,

    warningMessage:
        String?,

    errorMessage:
        String?,

    onRetry:
        () -> Unit,

    modifier:
        Modifier,

    content:
        @Composable () -> Unit,
) {
    LazyColumn(
        modifier =
            modifier
                .fillMaxSize()
                .padding(
                    horizontal =
                        20.dp,

                    vertical =
                        16.dp,
                ),

        verticalArrangement =
            Arrangement.spacedBy(
                12.dp,
            ),
    ) {
        item {
            Text(
                text =
                    title,

                modifier =
                    Modifier.fillMaxWidth(),

                style =
                    MaterialTheme
                        .typography
                        .headlineSmall,

                fontWeight =
                    FontWeight.Bold,

                textAlign =
                    if (
                        centerHeader
                    ) {
                        TextAlign.Center
                    } else {
                        TextAlign.Start
                    },
            )
        }

        item {
            Text(
                text =
                    description,

                modifier =
                    Modifier.fillMaxWidth(),

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,

                textAlign =
                    if (
                        centerHeader
                    ) {
                        TextAlign.Center
                    } else {
                        TextAlign.Start
                    },
            )
        }

        if (
            isLoading
        ) {
            item {
                Row(
                    horizontalArrangement =
                        Arrangement.spacedBy(
                            10.dp,
                        ),
                ) {
                    CircularProgressIndicator()

                    Text(
                        "대시보드 정보를 불러오는 중입니다.",
                    )
                }
            }
        }

        warningMessage
            ?.let {
                message ->

                item {
                    Text(
                        text =
                            message,

                        color =
                            MaterialTheme
                                .colorScheme
                                .tertiary,

                        fontWeight =
                            FontWeight.SemiBold,
                    )
                }
            }

        errorMessage
            ?.let {
                message ->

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
                        ) {
                            Text(
                                text =
                                    message,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .error,
                            )

                            TextButton(
                                onClick =
                                    onRetry,
                            ) {
                                Text(
                                    "다시 불러오기",
                                )
                            }
                        }
                    }
                }
            }

        item {
            Column(
                verticalArrangement =
                    Arrangement.spacedBy(
                        12.dp,
                    ),
            ) {
                content()
            }
        }
    }
}

@Composable
private fun DashboardMetricRow(
    first:
        @Composable () -> Unit,

    second:
        @Composable () -> Unit,
) {
    Row(
        modifier =
            Modifier.fillMaxWidth(),

        horizontalArrangement =
            Arrangement.spacedBy(
                12.dp,
            ),
    ) {
        Column(
            modifier =
                Modifier.weight(
                    1f,
                ),
        ) {
            first()
        }

        Column(
            modifier =
                Modifier.weight(
                    1f,
                ),
        ) {
            second()
        }
    }
}

@Composable
private fun DashboardMetricCard(
    title:
        String,

    value:
        String,

    description:
        String,

    onClick:
        (() -> Unit)?,
) {
    Card(
        modifier =
            Modifier
                .fillMaxWidth()
                .clickable(
                    enabled =
                        onClick != null,
                ) {
                    onClick?.invoke()
                },
        shape =
            RoundedCornerShape(
                22.dp,
            ),
        colors =
            CardDefaults.cardColors(
                containerColor =
                    Color.White,
            ),
        elevation =
            CardDefaults.cardElevation(
                defaultElevation = 3.dp,
            ),
        border =
            BorderStroke(
                1.dp,
                MaterialTheme
                    .colorScheme
                    .outlineVariant
                    .copy(alpha = 0.5f),
            ),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    16.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    7.dp,
                ),
        ) {
            Text(
                text =
                    title,

                style =
                    MaterialTheme
                        .typography
                        .bodySmall,

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )

            Text(
                text =
                    value,

                style =
                    MaterialTheme
                        .typography
                        .headlineSmall,

                fontWeight =
                    FontWeight.Bold,
            )

            Text(
                text =
                    description,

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

@Composable
private fun DashboardEmptyCard(
    text:
        String,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
        shape =
            RoundedCornerShape(
                22.dp,
            ),
        colors =
            CardDefaults.cardColors(
                containerColor =
                    Color.White,
            ),
        elevation =
            CardDefaults.cardElevation(
                defaultElevation = 2.dp,
            ),
        border =
            BorderStroke(
                1.dp,
                MaterialTheme
                    .colorScheme
                    .outlineVariant
                    .copy(alpha = 0.5f),
            ),
    ) {
        Text(
            text =
                text,

            modifier =
                Modifier.padding(
                    20.dp,
                ),

            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )
    }
}

private fun todayLabel():
    String {

    return LocalDate
        .now(
            ZoneId.of(
                "Asia/Seoul",
            ),
        )
        .format(
            DateTimeFormatter
                .ofPattern(
                    "M월 d일 EEEE",
                    Locale.KOREA,
                ),
        )
}

private fun Double.toDisplayHour():
    String {

    val rounded =
        kotlin.math
            .round(
                this *
                    10.0,
            ) /
            10.0

    return if (
        rounded %
        1.0 ==
        0.0
    ) {
        rounded
            .toInt()
            .toString()
    } else {
        rounded
            .toString()
    }
}

private fun Long.toWonText():
    String {

    return "${NumberFormat.getNumberInstance(Locale.KOREA).format(this)}원"
}

@Composable
private fun GuardianHomeAssignmentStatusBadge(
    status:
        String,

    isCompletionRequested:
        Boolean,
) {
    val normalizedStatus =
        status
            .trim()
            .uppercase()

    val label =
        if (
            normalizedStatus ==
                "ACTIVE" &&
            isCompletionRequested
        ) {
            "완료 확인 대기"
        } else {
            normalizedStatus
                .toGuardianCareStatusLabel()
        }

    val backgroundColor =
        when (
            normalizedStatus
        ) {
            "ACTIVE" ->
                if (
                    isCompletionRequested
                ) {
                    Color(
                        0xFFFFF7ED,
                    )
                } else {
                    Color(
                        0xFFECFDF5,
                    )
                }

            "ACCEPTED" ->
                Color(
                    0xFFEFF6FF,
                )

            "REQUESTED" ->
                Color(
                    0xFFFFFBEB,
                )

            else ->
                MaterialTheme
                    .colorScheme
                    .surfaceVariant
        }

    val borderColor =
        when (
            normalizedStatus
        ) {
            "ACTIVE" ->
                if (
                    isCompletionRequested
                ) {
                    Color(
                        0xFFFED7AA,
                    )
                } else {
                    Color(
                        0xFFA7F3D0,
                    )
                }

            "ACCEPTED" ->
                Color(
                    0xFFBFDBFE,
                )

            "REQUESTED" ->
                Color(
                    0xFFFDE68A,
                )

            else ->
                MaterialTheme
                    .colorScheme
                    .outlineVariant
        }

    val textColor =
        when (
            normalizedStatus
        ) {
            "ACTIVE" ->
                if (
                    isCompletionRequested
                ) {
                    Color(
                        0xFFC2410C,
                    )
                } else {
                    Color(
                        0xFF047857,
                    )
                }

            "ACCEPTED" ->
                Color(
                    0xFF1D4ED8,
                )

            "REQUESTED" ->
                Color(
                    0xFFB45309,
                )

            else ->
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant
        }

    Surface(
        color =
            backgroundColor,

        contentColor =
            textColor,

        shape =
            RoundedCornerShape(
                8.dp,
            ),

        border =
            BorderStroke(
                width =
                    1.dp,

                color =
                    borderColor,
            ),
    ) {
        Text(
            text =
                label,

            modifier =
                Modifier.padding(
                    horizontal =
                        8.dp,

                    vertical =
                        4.dp,
                ),

            style =
                MaterialTheme
                    .typography
                    .labelSmall,

            color =
                textColor,

            fontWeight =
                FontWeight.SemiBold,
        )
    }
}

private fun String?.toHomeHourlyRateText():
    String {

    val amount =
        this
            ?.toDoubleOrNull()
            ?.takeIf {
                it >
                    0.0
            }
            ?: return "시급 미입력"

    return "시급 ${
        NumberFormat
            .getNumberInstance(
                Locale.KOREA,
            )
            .format(
                amount,
            )
    }원"
}