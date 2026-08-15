package com.domandev.kscp.feature.home

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CardDefaults
import androidx.compose.ui.graphics.Color
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.style.TextAlign
import com.domandev.kscp.feature.guardianpatient.GuardianCareProgress
import com.domandev.kscp.feature.guardianpatient.toGuardianCareStatusLabel
import com.domandev.kscp.feature.guardianpatient.GuardianPatientStatusBadge
import com.domandev.kscp.feature.guardianpatient.GuardianAssignmentSummaryCard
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
                                            patient.name,

                                        style =
                                            MaterialTheme
                                                .typography
                                                .titleMedium,

                                        fontWeight =
                                            FontWeight.Bold,
                                    )

                                    GuardianPatientStatusBadge(
                                        status =
                                            patient.careStatus,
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

                                    GuardianAssignmentSummaryCard(
                                        caregiverName =
                                            assignment
                                                .caregiverName,

                                        periodText =
                                            "${assignment.startDate} ~ ${assignment.endDate}",

                                        supportingText =
                                            if (
                                                patient.pendingRequestCount >
                                                1
                                            ) {
                                                "현재 수락 대기 요청 ${patient.pendingRequestCount}건"
                                            } else {
                                                null
                                            },

                                        action = {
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
                                        },
                                    )
                                }
                                ?: GuardianAssignmentSummaryCard(
                                    caregiverName =
                                        null,

                                    periodText =
                                        null,

                                    emptyMessage =
                                        "현재 배정된 간병인이 없습니다.",

                                    action = {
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
                                        ) {
                                            Text(
                                                text =
                                                    "간병인 배정",

                                                fontWeight =
                                                    FontWeight.SemiBold,
                                            )
                                        }
                                    },
                                ) 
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

    refreshKey:
        Int = 0,

    onNavigate:
        (String) -> Unit,

    onOpenChecklistPatient:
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

    LaunchedEffect(
        refreshKey,
    ) {
        /*
        * 최초 화면 진입은 ViewModel의 init에서
        * 이미 loadDashboard()를 실행한다.
        *
        * 이후 사이드바/하단 메뉴의 홈을 누를 때만
        * refreshKey가 증가하므로 다시 조회한다.
        */
        if (
            refreshKey >
            0
        ) {
            homeViewModel
                .loadDashboard()
        }
    }

    RoleDashboardContainer(
        title =
            "${user.name ?: "간병인"}님, 안녕하세요",

        description =
            "${todayLabel()} · 오늘도 따뜻한 돌봄 부탁드립니다.",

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
                            "patients",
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
                            "records-checklist",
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
                            "requests-requested",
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

        CaregiverTodayChecklistCard(
            uiState =
                uiState,

            onOpenChecklist = {
                onNavigate(
                    "records-checklist",
                )
            },

            onOpenPatientChecklist = {
                assignmentId ->

                onOpenChecklistPatient(
                    assignmentId,
                )
            },
        )

    }
}

@Composable
private fun CaregiverTodayChecklistCard(
    uiState:
        CaregiverHomeUiState,

    onOpenChecklist:
        () -> Unit,

    onOpenPatientChecklist:
        (String) -> Unit,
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
                defaultElevation =
                    2.dp,
            ),

        border =
            BorderStroke(
                width =
                    1.dp,

                color =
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
                    14.dp,
                ),
        ) {
            /*
             * 제목
             */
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
                            4.dp,
                        ),
                ) {
                    Text(
                        text =
                            "오늘의 체크리스트",

                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,

                        fontWeight =
                            FontWeight.Bold,
                    )

                    Text(
                        text =
                            "저장된 돌봄 기록을 기준으로 집계합니다.",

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

                TextButton(
                    onClick =
                        onOpenChecklist,
                ) {
                    Text(
                        text =
                            "전체 보기 ›",

                        fontWeight =
                            FontWeight.SemiBold,
                    )
                }
            }

            /*
             * 전체 완료율
             */
            Card(
                modifier =
                    Modifier.fillMaxWidth(),

                colors =
                    CardDefaults.cardColors(
                        containerColor =
                            MaterialTheme
                                .colorScheme
                                .surfaceVariant
                                .copy(
                                    alpha =
                                        0.35f,
                                ),
                    ),

                elevation =
                    CardDefaults.cardElevation(
                        defaultElevation =
                            0.dp,
                    ),
            ) {
                Column(
                    modifier =
                        Modifier.padding(
                            16.dp,
                        ),

                    verticalArrangement =
                        Arrangement.spacedBy(
                            10.dp,
                        ),
                ) {
                    Row(
                        modifier =
                            Modifier.fillMaxWidth(),

                        horizontalArrangement =
                            Arrangement.SpaceBetween,

                        verticalAlignment =
                            Alignment.Bottom,
                    ) {
                        Column(
                            verticalArrangement =
                                Arrangement.spacedBy(
                                    4.dp,
                                ),
                        ) {
                            Text(
                                text =
                                    "전체 완료율",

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
                                    if (
                                        uiState.hasLoaded
                                    ) {
                                        "${uiState.checklistCompletionRate}%"
                                    } else {
                                        "-"
                                    },

                                style =
                                    MaterialTheme
                                        .typography
                                        .headlineSmall,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,

                                fontWeight =
                                    FontWeight.Bold,
                            )
                        }

                        Text(
                            text =
                                if (
                                    uiState.hasLoaded
                                ) {
                                    "${uiState.checklistCompletedCount} / ${uiState.checklistTotalCount}"
                                } else {
                                    "- / -"
                                },

                            style =
                                MaterialTheme
                                    .typography
                                    .bodyMedium,

                            fontWeight =
                                FontWeight.SemiBold,

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        )
                    }

                    LinearProgressIndicator(
                        progress = {
                            if (
                                uiState.hasLoaded
                            ) {
                                uiState
                                    .checklistCompletionRate /
                                    100f
                            } else {
                                0f
                            }
                        },

                        modifier =
                            Modifier.fillMaxWidth(),
                    )
                }
            }

            /*
             * 환자 목록
             */
            when {
                !uiState.hasLoaded -> {
                    Text(
                        text =
                            "체크리스트를 불러오는 중입니다.",

                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .padding(
                                    vertical =
                                        12.dp,
                                ),

                        textAlign =
                            TextAlign.Center,

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }

                uiState
                    .todayChecklistPatients
                    .isEmpty() -> {

                    Text(
                        text =
                            "오늘 해야 할 진행 중 체크리스트가 없습니다.",

                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .padding(
                                    vertical =
                                        12.dp,
                                ),

                        textAlign =
                            TextAlign.Center,

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                }

                else -> {
                    uiState
                        .todayChecklistPatients
                        .take(
                            4,
                        )
                        .forEach {
                            patient ->

                            CaregiverTodayChecklistPatientCard(
                                patient =
                                    patient,

                                onClick = {
                                    onOpenPatientChecklist(
                                        patient.assignmentId,
                                    )
                                },
                            )
                        }

                    if (
                        uiState
                            .todayChecklistPatients
                            .size >
                        4
                    ) {
                        Text(
                            text =
                                "외 ${uiState.todayChecklistPatients.size - 4}명의 체크리스트가 있습니다.",

                            modifier =
                                Modifier.fillMaxWidth(),

                            textAlign =
                                TextAlign.Center,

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

@Composable
private fun CaregiverTodayChecklistPatientCard(
    patient:
        CaregiverHomeChecklistPatientSummary,

    onClick:
        () -> Unit,
) {
    Card(
        modifier =
            Modifier
                .fillMaxWidth()
                .clickable(
                    onClick =
                        onClick,
                ),

        colors =
            CardDefaults.cardColors(
                containerColor =
                    MaterialTheme
                        .colorScheme
                        .surface,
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
                Modifier.padding(
                    14.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    8.dp,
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
                Text(
                    text =
                        patient.patientName,

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        if (
                            patient.loadFailed
                        ) {
                            "조회 실패"
                        } else {
                            "${patient.completionRate}%"
                        },

                    color =
                        if (
                            patient.loadFailed
                        ) {
                            MaterialTheme
                                .colorScheme
                                .error
                        } else {
                            MaterialTheme
                                .colorScheme
                                .primary
                        },

                    fontWeight =
                        FontWeight.Bold,
                )
            }

            if (
                patient.loadFailed
            ) {
                Text(
                    text =
                        "저장된 체크 상태를 불러오지 못했습니다.",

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
                Text(
                    text =
                        "${patient.completedCount}개 완료 · ${patient.remainingCount}개 남음",

                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )

                LinearProgressIndicator(
                    progress = {
                        patient
                            .completionRate /
                            100f
                    },

                    modifier =
                        Modifier.fillMaxWidth(),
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