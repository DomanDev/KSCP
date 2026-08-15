package com.domandev.kscp.feature.careplan

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.repository.CaregiverAssignedSchedule
import com.domandev.kscp.data.repository.CaregiverAssignment
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.data.repository.CaregiverScheduleDay
import com.domandev.kscp.data.repository.CaregiverScheduleTask
import com.domandev.kscp.feature.patient.CaregiverPatientDetailDialog
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private val caregiverCarePlanDayOrder =
    listOf(
        "월요일",
        "화요일",
        "수요일",
        "목요일",
        "금요일",
        "토요일",
        "일요일",
    )

private val carePlanApprovedAtFormatter =
    DateTimeFormatter.ofPattern(
        "yyyy. MM. dd. a h:mm",
        Locale.KOREAN,
    )

@Composable
fun CaregiverCarePlanScreen(
    assignmentRepository:
        CaregiverAssignmentRepository,

    patientRepository:
        CaregiverPatientRepository,

    modifier:
        Modifier = Modifier,
) {
    val carePlanViewModel:
        CaregiverCarePlanViewModel =
        viewModel(
            factory =
                CaregiverCarePlanViewModel
                    .Factory(
                        assignmentRepository =
                            assignmentRepository,
                    ),
        )

    val uiState =
        carePlanViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    var patientDetailId
        by rememberSaveable {
            mutableStateOf<String?>(
                null,
            )
        }

    LazyColumn(
        modifier =
            modifier.fillMaxSize(),

        contentPadding =
            PaddingValues(
                horizontal =
                    16.dp,

                vertical =
                    18.dp,
            ),

        verticalArrangement =
            Arrangement.spacedBy(
                16.dp,
            ),
    ) {
        item {
            Text(
                text =
                    "배정된 환자의 최종 승인 케어 계획을 요일별로 확인합니다.",

                modifier =
                    Modifier.fillMaxWidth(),

                textAlign =
                    TextAlign.Center,

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,
            )
        }

        when {
            uiState.isLoading &&
                !uiState.hasLoaded -> {

                item {
                    CarePlanLoadingCard()
                }
            }

            uiState.errorMessage !=
                null -> {

                item {
                    CarePlanErrorCard(
                        message =
                            uiState.errorMessage,

                        onRetry =
                            carePlanViewModel::
                                loadCarePlans,
                    )
                }
            }

            uiState.rows
                .isEmpty() -> {

                item {
                    CarePlanMessageCard(
                        message =
                            "현재 케어 계획을 확인할 수 있는 배정 환자가 없습니다.",
                    )
                }
            }

            else -> {
                item {
                    CarePlanPatientSelector(
                        rows =
                            uiState.rows,

                        selectedPatientId =
                            uiState
                                .selectedPatientId,

                        onSelect =
                            carePlanViewModel::
                                selectPatient,
                    )
                }

                if (
                    uiState.missingScheduleCount >
                    0
                ) {
                    item {
                        Surface(
                            modifier =
                                Modifier.fillMaxWidth(),

                            shape =
                                RoundedCornerShape(
                                    16.dp,
                                ),

                            color =
                                MaterialTheme
                                    .colorScheme
                                    .secondaryContainer,
                        ) {
                            Text(
                                text =
                                    "담당 환자 ${uiState.missingScheduleCount}명의 최종 승인 케어 계획을 불러오지 못했습니다.",

                                modifier =
                                    Modifier.padding(
                                        16.dp,
                                    ),

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .onSecondaryContainer,
                            )
                        }
                    }
                }

                uiState.selectedRow
                    ?.let {
                        row ->

                        item {
                            CarePlanContent(
                                row =
                                    row,

                                onPatientDetail = {
                                    patientDetailId =
                                        row.assignment
                                            .patientId
                                },
                            )
                        }
                    }
                    ?: item {
                        CarePlanMessageCard(
                            message =
                                "환자를 선택하면 해당 환자의 최종 승인 케어 계획이 표시됩니다.",
                        )
                    }
            }
        }
    }

    patientDetailId
        ?.let {
            patientId ->

            CaregiverPatientDetailDialog(
                patientId =
                    patientId,

                patientRepository =
                    patientRepository,

                onDismiss = {
                    patientDetailId =
                        null
                },
            )
        }
}

@Composable
private fun CarePlanPatientSelector(
    rows:
        List<CaregiverAssignedSchedule>,

    selectedPatientId:
        String?,

    onSelect:
        (String) -> Unit,
) {
    var expanded
        by rememberSaveable {
            mutableStateOf(
                false,
            )
        }

    val selectedRow =
        rows.firstOrNull {
            it.assignment.patientId ==
                selectedPatientId
        }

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
                    MaterialTheme
                        .colorScheme
                        .surface,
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
                    18.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
        ) {
            Text(
                text =
                    "환자 선택",

                style =
                    MaterialTheme
                        .typography
                        .titleMedium,

                fontWeight =
                    FontWeight.Bold,
            )

            Text(
                text =
                    "최종 승인 케어 계획을 확인할 환자를 선택해 주세요.",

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
                        4.dp,
                    ),
            )

            Box(
                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                OutlinedButton(
                    onClick = {
                        expanded =
                            true
                    },

                    modifier =
                        Modifier.fillMaxWidth(),
                ) {
                    Text(
                        text =
                            selectedRow
                                ?.let {
                                    "${it.assignment.patientName} · ${it.assignment.status.toCarePlanStatusLabel()}"
                                }
                                ?: "환자 선택",
                    )
                }

                DropdownMenu(
                    expanded =
                        expanded,

                    onDismissRequest = {
                        expanded =
                            false
                    },
                ) {
                    rows.forEach {
                        row ->

                        DropdownMenuItem(
                            text = {
                                Text(
                                    text =
                                        "${row.assignment.patientName} · ${row.assignment.status.toCarePlanStatusLabel()}",
                                )
                            },

                            onClick = {
                                expanded =
                                    false

                                onSelect(
                                    row.assignment
                                        .patientId,
                                )
                            },
                        )
                    }
                }
            }

            Text(
                text =
                    "현재 확인 가능한 배정 환자 ${rows.size}명",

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
private fun CarePlanContent(
    row:
        CaregiverAssignedSchedule,

    onPatientDetail:
        () -> Unit,
) {
    val assignment =
        row.assignment

    val schedule =
        row.schedule

    val orderedDays =
        schedule
            .toOrderedCarePlanDays()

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
                    MaterialTheme
                        .colorScheme
                        .surface,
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
                    18.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    16.dp,
                ),
        ) {
            Text(
                text =
                    "최종 승인 케어 계획",

                style =
                    MaterialTheme
                        .typography
                        .labelLarge,

                color =
                    MaterialTheme
                        .colorScheme
                        .primary,

                fontWeight =
                    FontWeight.Bold,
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
                        Modifier.weight(
                            1f,
                        ),
                ) {
                    Text(
                        text =
                            schedule.patientName,

                        style =
                            MaterialTheme
                                .typography
                                .headlineSmall,

                        fontWeight =
                            FontWeight.Bold,
                    )

                    Spacer(
                        modifier =
                            Modifier.height(
                                4.dp,
                            ),
                    )

                    Text(
                        text =
                            "관리자 검토와 최종 승인이 완료된 돌봄 계획입니다.",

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

                CarePlanStatusBadge(
                    status =
                        assignment.status,
                )
            }

            OutlinedButton(
                onClick =
                    onPatientDetail,

                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text(
                    "환자 상세 정보",
                )
            }

            HorizontalDivider()

            CarePlanInfoCard(
                assignment =
                    assignment,

                approvedAt =
                    schedule.approvedAt,
            )

            schedule.vipPlan
                ?.let {
                    vipPlan ->

                    Surface(
                        modifier =
                            Modifier.fillMaxWidth(),

                        shape =
                            RoundedCornerShape(
                                18.dp,
                            ),

                        color =
                            MaterialTheme
                                .colorScheme
                                .primaryContainer
                                .copy(
                                    alpha =
                                        0.55f,
                                ),

                        border =
                            BorderStroke(
                                width =
                                    1.dp,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary
                                        .copy(
                                            alpha =
                                                0.2f,
                                        ),
                            ),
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
                                    "핵심 돌봄 계획",

                                style =
                                    MaterialTheme
                                        .typography
                                        .labelMedium,

                                color =
                                    MaterialTheme
                                        .colorScheme
                                        .primary,

                                fontWeight =
                                    FontWeight.Bold,
                            )

                            Text(
                                text =
                                    vipPlan.title
                                        ?: "최종 승인 돌봄 계획",

                                style =
                                    MaterialTheme
                                        .typography
                                        .titleLarge,

                                fontWeight =
                                    FontWeight.Bold,
                            )

                            vipPlan.subtitle
                                ?.let {
                                    subtitle ->

                                    Text(
                                        text =
                                            subtitle,

                                        color =
                                            MaterialTheme
                                                .colorScheme
                                                .onPrimaryContainer,
                                    )
                                }
                        }
                    }
                }

            Column(
                verticalArrangement =
                    Arrangement.spacedBy(
                        5.dp,
                    ),
            ) {
                Text(
                    text =
                        "주간 돌봄 일정",

                    style =
                        MaterialTheme
                            .typography
                            .titleLarge,

                    fontWeight =
                        FontWeight.Bold,
                )

                Text(
                    text =
                        "요일별 패널을 선택하면 상세 돌봄 계획을 확인할 수 있습니다.",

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

            orderedDays.forEach {
                day ->

                CarePlanDayPanel(
                    day =
                        day,
                )
            }
        }
    }
}

@Composable
private fun CarePlanInfoCard(
    assignment:
        CaregiverAssignment,

    approvedAt:
        String?,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),

        shape =
            RoundedCornerShape(
                16.dp,
            ),

        color =
            MaterialTheme
                .colorScheme
                .surfaceVariant
                .copy(
                    alpha =
                        0.3f,
                ),

        border =
            BorderStroke(
                1.dp,
                MaterialTheme
                    .colorScheme
                    .outlineVariant,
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
            CarePlanInfoRow(
                label =
                    "배정 기간",

                value =
                    "${assignment.startDate} ~ ${assignment.endDate}",
            )

            HorizontalDivider()

            CarePlanInfoRow(
                label =
                    "최종 승인일",

                value =
                    approvedAt
                        .toCarePlanApprovedAtLabel(),
            )

            HorizontalDivider()

            CarePlanInfoRow(
                label =
                    "배정 상태",

                value =
                    assignment.status
                        .toCarePlanStatusLabel(),
            )
        }
    }
}

@Composable
private fun CarePlanInfoRow(
    label:
        String,

    value:
        String,
) {
    Row(
        modifier =
            Modifier.fillMaxWidth(),

        horizontalArrangement =
            Arrangement.SpaceBetween,
    ) {
        Text(
            text =
                label,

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

            fontWeight =
                FontWeight.SemiBold,
        )
    }
}

@Composable
private fun CarePlanDayPanel(
    day:
        CaregiverScheduleDay,
) {
    var expanded
        by rememberSaveable(
            day.day,
        ) {
            mutableStateOf(
                false,
            )
        }

    Card(
        modifier =
            Modifier.fillMaxWidth(),

        colors =
            CardDefaults.cardColors(
                containerColor =
                    MaterialTheme
                        .colorScheme
                        .surface,
            ),

        border =
            BorderStroke(
                1.dp,
                MaterialTheme
                    .colorScheme
                    .outlineVariant,
            ),
    ) {
        Column {
            Surface(
                onClick = {
                    expanded =
                        !expanded
                },

                color =
                    MaterialTheme
                        .colorScheme
                        .surfaceVariant
                        .copy(
                            alpha =
                                0.25f,
                        ),
            ) {
                Row(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .padding(
                                16.dp,
                            ),

                    horizontalArrangement =
                        Arrangement.SpaceBetween,

                    verticalAlignment =
                        Alignment.CenterVertically,
                ) {
                    Column {
                        Text(
                            text =
                                day.day,

                            style =
                                MaterialTheme
                                    .typography
                                    .titleMedium,

                            fontWeight =
                                FontWeight.Bold,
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

                    Text(
                        text =
                            if (
                                expanded
                            ) {
                                "▲"
                            } else {
                                "▼"
                            },

                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,

                        fontWeight =
                            FontWeight.Bold,
                    )
                }
            }

            if (
                expanded
            ) {
                HorizontalDivider()

                if (
                    day.tasks.isEmpty()
                ) {
                    Text(
                        text =
                            "등록된 일정이 없습니다.",

                        modifier =
                            Modifier.padding(
                                18.dp,
                            ),

                        color =
                            MaterialTheme
                                .colorScheme
                                .onSurfaceVariant,
                    )
                } else {
                    day.tasks
                        .forEachIndexed {
                            index,
                            task ->

                            if (
                                index >
                                0
                            ) {
                                HorizontalDivider()
                            }

                            CarePlanTaskItem(
                                task =
                                    task,
                            )
                        }
                }
            }
        }
    }
}

@Composable
private fun CarePlanTaskItem(
    task:
        CaregiverScheduleTask,
) {
    Column(
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(
                    16.dp,
                ),

        verticalArrangement =
            Arrangement.spacedBy(
                7.dp,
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
                    task.time.ifBlank {
                        "시간 미정"
                    },

                fontWeight =
                    FontWeight.Bold,
            )

            task.priority
                .trim()
                .takeIf {
                    it.isNotBlank()
                }
                ?.let {
                    priority ->

                    Text(
                        text =
                            priority,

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
        }

        task.category
            .trim()
            .takeIf {
                it.isNotBlank()
            }
            ?.let {
                category ->

                Text(
                    text =
                        category,

                    style =
                        MaterialTheme
                            .typography
                            .labelMedium,

                    color =
                        MaterialTheme
                            .colorScheme
                            .primary,
                )
            }

        Text(
            text =
                task.title.ifBlank {
                    "돌봄 일정"
                },

            fontWeight =
                FontWeight.SemiBold,
        )

        task.detail
            .trim()
            .takeIf {
                it.isNotBlank()
            }
            ?.let {
                detail ->

                Text(
                    text =
                        detail,

                    style =
                        MaterialTheme
                            .typography
                            .bodyMedium,

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )
            }

        task.reason
            .trim()
            .takeIf {
                it.isNotBlank()
            }
            ?.let {
                reason ->

                Text(
                    text =
                        "돌봄 근거 · $reason",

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
private fun CarePlanStatusBadge(
    status:
        String,
) {
    Surface(
        shape =
            RoundedCornerShape(
                10.dp,
            ),

        color =
            MaterialTheme
                .colorScheme
                .primaryContainer,
    ) {
        Text(
            text =
                status
                    .toCarePlanStatusLabel(),

            modifier =
                Modifier.padding(
                    horizontal =
                        10.dp,

                    vertical =
                        6.dp,
                ),

            style =
                MaterialTheme
                    .typography
                    .labelMedium,

            color =
                MaterialTheme
                    .colorScheme
                    .primary,

            fontWeight =
                FontWeight.Bold,
        )
    }
}

@Composable
private fun CarePlanLoadingCard() {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        28.dp,
                    ),

            horizontalArrangement =
                Arrangement.Center,

            verticalAlignment =
                Alignment.CenterVertically,
        ) {
            CircularProgressIndicator()

            Text(
                text =
                    "배정 환자와 케어 계획을 불러오는 중입니다.",

                modifier =
                    Modifier.padding(
                        start =
                            12.dp,
                    ),
            )
        }
    }
}

@Composable
private fun CarePlanErrorCard(
    message:
        String,

    onRetry:
        () -> Unit,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    20.dp,
                ),

            verticalArrangement =
                Arrangement.spacedBy(
                    14.dp,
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

            Button(
                onClick =
                    onRetry,

                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text(
                    "다시 시도",
                )
            }
        }
    }
}

@Composable
private fun CarePlanMessageCard(
    message:
        String,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Text(
            text =
                message,

            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        horizontal =
                            20.dp,

                        vertical =
                            36.dp,
                    ),

            textAlign =
                TextAlign.Center,

            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )
    }
}

private fun com.domandev.kscp.data.repository
    .CaregiverAssignmentSchedule
    .toOrderedCarePlanDays():
    List<CaregiverScheduleDay> {

    return caregiverCarePlanDayOrder
        .map {
            expectedDay ->

            days.firstOrNull {
                day ->

                day.day
                    .toCarePlanDayLabel() ==
                    expectedDay
            }
                ?: CaregiverScheduleDay(
                    day =
                        expectedDay,

                    tasks =
                        emptyList(),
                )
        }
}

private fun String
    .toCarePlanDayLabel():
    String {

    val normalized =
        trim()
            .lowercase(
                Locale.ROOT,
            )

    return when {
        normalized.contains(
            "월",
        ) ||
            normalized.contains(
                "mon",
            ) ->
            "월요일"

        normalized.contains(
            "화",
        ) ||
            normalized.contains(
                "tue",
            ) ->
            "화요일"

        normalized.contains(
            "수",
        ) ||
            normalized.contains(
                "wed",
            ) ->
            "수요일"

        normalized.contains(
            "목",
        ) ||
            normalized.contains(
                "thu",
            ) ->
            "목요일"

        normalized.contains(
            "금",
        ) ||
            normalized.contains(
                "fri",
            ) ->
            "금요일"

        normalized.contains(
            "토",
        ) ||
            normalized.contains(
                "sat",
            ) ->
            "토요일"

        normalized.contains(
            "일",
        ) ||
            normalized.contains(
                "sun",
            ) ->
            "일요일"

        else ->
            this
    }
}

private fun String
    .toCarePlanStatusLabel():
    String {

    return when (
        this
    ) {
        CaregiverAssignment
            .STATUS_REQUESTED ->
            "응답 대기"

        CaregiverAssignment
            .STATUS_ACCEPTED ->
            "수락 완료"

        CaregiverAssignment
            .STATUS_ACTIVE ->
            "돌봄 진행 중"

        CaregiverAssignment
            .STATUS_COMPLETED ->
            "돌봄 완료"

        CaregiverAssignment
            .STATUS_REJECTED ->
            "거절"

        CaregiverAssignment
            .STATUS_CANCELLED ->
            "취소"

        else ->
            this
    }
}

private fun String?
    .toCarePlanApprovedAtLabel():
    String {

    val value =
        this
            ?.trim()
            ?.takeIf {
                it.isNotBlank()
            }
            ?: return "-"

    val koreaZone =
        ZoneId.of(
            "Asia/Seoul",
        )

    return runCatching {
        OffsetDateTime
            .parse(
                value,
            )
            .atZoneSameInstant(
                koreaZone,
            )
            .format(
                carePlanApprovedAtFormatter,
            )
    }.recoverCatching {
        LocalDateTime
            .parse(
                value,
            )
            .format(
                carePlanApprovedAtFormatter,
            )
    }.getOrElse {
        value
            .replace(
                "T",
                " ",
            )
            .take(
                16,
            )
    }
}