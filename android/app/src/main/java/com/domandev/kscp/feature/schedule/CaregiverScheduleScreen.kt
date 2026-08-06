package com.domandev.kscp.feature.schedule

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CircularProgressIndicator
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
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material3.FloatingActionButton
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.text.style.TextAlign
import kotlinx.coroutines.launch
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import java.time.LocalDate
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import androidx.compose.foundation.layout.size
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.BorderStroke
import androidx.compose.material3.CardDefaults
import com.domandev.kscp.ui.theme.CareScheduleHeader
import com.domandev.kscp.ui.theme.CareSoftPrimary
import com.domandev.kscp.ui.theme.CareTodayHeader

private val dayTitleFormatter =
    DateTimeFormatter.ofPattern(
        "M월 d일 (E)",
        Locale.KOREAN,
    )

private val detailDateFormatter =
    DateTimeFormatter.ofPattern(
        "yyyy년 M월 d일 EEEE",
        Locale.KOREAN,
    )

@Composable
fun CaregiverScheduleScreen(
    assignmentRepository:
        CaregiverAssignmentRepository,
    modifier: Modifier = Modifier,
) {
    val scheduleViewModel:
        CaregiverScheduleViewModel =
        viewModel(
            factory =
                CaregiverScheduleViewModel
                    .Factory(
                        assignmentRepository =
                            assignmentRepository,
                    ),
        )

    val uiState =
        scheduleViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    val totalEventCount =
        uiState.days.sumOf {
            it.events.size
        }

    val listState =
        rememberLazyListState()

    val coroutineScope =
        rememberCoroutineScope()

    Box(
        modifier =
            modifier.fillMaxSize(),
    ) {
        LazyColumn(
            modifier =
                Modifier.fillMaxSize(),
            state =
                listState,
            contentPadding =
                PaddingValues(
                    start = 16.dp,
                    top = 18.dp,
                    end = 16.dp,
                    bottom = 96.dp,
                ),
                verticalArrangement =
                    Arrangement.spacedBy(
                        12.dp,
                    ),
            ) {
                item {
                        Text(
                            text =
                                "담당 환자의 최종 승인 케어 일정을 주간 단위로 확인합니다.",
                            modifier =
                                Modifier.fillMaxWidth(),
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                            textAlign =
                                TextAlign.Center,
                        )
                }

                item {
                    WeekNavigationCard(
                        weekStart =
                            uiState.weekStart,
                        onPreviousWeek =
                            scheduleViewModel::
                                showPreviousWeek,
                        onCurrentWeek =
                            scheduleViewModel::
                                showCurrentWeek,
                        onNextWeek =
                            scheduleViewModel::
                                showNextWeek,
                    )
                }

                when {
                    uiState.isLoading &&
                        !uiState.hasLoaded -> {
                        item {
                            LoadingScheduleCard()
                        }
                    }

                    uiState.errorMessage != null -> {
                        item {
                            ScheduleErrorCard(
                                message =
                                    uiState
                                        .errorMessage,
                                onRetry =
                                    scheduleViewModel::
                                        loadSchedules,
                            )
                        }
                    }

                    else -> {
                        if (uiState.isLoading) {
                            item {
                                Row(
                                    modifier =
                                        Modifier
                                            .fillMaxWidth()
                                            .padding(
                                                vertical =
                                                    8.dp,
                                            ),
                                    horizontalArrangement =
                                        Arrangement.Center,
                                    verticalAlignment =
                                        Alignment.CenterVertically,
                                ) {
                                    CircularProgressIndicator()

                                    Text(
                                        text =
                                            "일정을 새로 불러오는 중입니다.",
                                        modifier =
                                            Modifier.padding(
                                                start = 12.dp,
                                            ),
                                    )
                                }
                            }
                        }

                        if (
                            uiState
                                .missingScheduleCount >
                            0
                        ) {
                            item {
                                MissingScheduleCard(
                                    count =
                                        uiState
                                            .missingScheduleCount,
                                )
                            }
                        }

                        item {
                            ScheduleSummaryCard(
                                patientCount =
                                    uiState
                                        .assignedPatientCount,
                                eventCount =
                                    totalEventCount,
                            )
                        }

                        if (
                            uiState
                                .assignedPatientCount ==
                            0
                        ) {
                            item {
                                EmptyScheduleCard(
                                    message =
                                        "현재 수락 완료 또는 돌봄 진행 중인 담당 환자가 없습니다.",
                                )
                            }
                        } else {
                            items(
                                items =
                                    uiState.days,
                                key = {
                                    it.date.toString()
                                },
                            ) {
                                daySection ->

                                ScheduleDateSection(
                                    section =
                                        daySection,
                                    onSelectEvent =
                                        scheduleViewModel::
                                            selectEvent,
                                )
                            }
                        }
                    }
                }  
        }
        if (listState.canScrollBackward) {
                FloatingActionButton(
                    onClick = {
                        coroutineScope.launch {
                            listState.animateScrollToItem(
                                index = 0,
                            )
                        }
                    },
                    modifier =
                        Modifier
                            .align(
                                Alignment.BottomEnd,
                            )
                            .padding(
                                end = 18.dp,
                                bottom = 18.dp,
                            )
                            .size(64.dp),
                    containerColor =
                        MaterialTheme
                            .colorScheme
                            .primaryContainer,
                    contentColor =
                        MaterialTheme
                            .colorScheme
                            .primary,
                ) {
                    Text(
                        text = "↑",
                        fontSize = 32.sp,
                        lineHeight = 32.sp,
                        fontWeight =
                            FontWeight.ExtraBold,
                    )
                }
        }
    }

    uiState.selectedEvent
        ?.let {
            event ->

            ScheduleEventDetailDialog(
                event = event,
                onDismiss =
                    scheduleViewModel::
                        closeEventDetail,
            )
        }
}

@Composable
private fun WeekNavigationCard(
    weekStart: LocalDate,
    onPreviousWeek: () -> Unit,
    onCurrentWeek: () -> Unit,
    onNextWeek: () -> Unit,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
        colors =
            CardDefaults
                .cardColors(
                    containerColor =
                        MaterialTheme
                            .colorScheme
                            .surface,
                ),
        elevation =
            CardDefaults
                .cardElevation(
                    defaultElevation =
                        0.dp,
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
                Modifier.padding(
                    16.dp,
                ),
            horizontalAlignment =
                Alignment.CenterHorizontally,
        ) {
            Row(
                modifier =
                    Modifier.fillMaxWidth(),
                horizontalArrangement =
                    Arrangement.SpaceBetween,
                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                OutlinedButton(
                    onClick =
                        onPreviousWeek,
                ) {
                    Text("‹")
                }

                Column(
                    horizontalAlignment =
                        Alignment
                            .CenterHorizontally,
                    modifier =
                        Modifier.padding(
                            horizontal =
                                8.dp,
                        ),
                ) {
                    Text(
                        text =
                            formatWeekTitle(
                                weekStart,
                            ),
                        style =
                            MaterialTheme
                                .typography
                                .titleMedium,
                        fontWeight =
                            FontWeight.Bold,
                    )

                    Text(
                        text = "주간 일정",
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

                OutlinedButton(
                    onClick =
                        onNextWeek,
                ) {
                    Text("›")
                }
            }

            Spacer(
                modifier =
                    Modifier.height(
                        10.dp,
                    ),
            )

            OutlinedButton(
                onClick =
                    onCurrentWeek,
                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text("이번 주로 이동")
            }
        }
    }
}

@Composable
private fun LoadingScheduleCard() {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        vertical = 36.dp,
                        horizontal = 20.dp,
                    ),
            horizontalArrangement =
                Arrangement.Center,
            verticalAlignment =
                Alignment.CenterVertically,
        ) {
            CircularProgressIndicator()

            Text(
                text =
                    "담당 환자의 일정을 불러오는 중입니다.",
                modifier =
                    Modifier.padding(
                        start = 12.dp,
                    ),
            )
        }
    }
}

@Composable
private fun ScheduleErrorCard(
    message: String,
    onRetry: () -> Unit,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier =
                Modifier.padding(
                    18.dp,
                ),
        ) {
            Text(
                text = message,
                color =
                    MaterialTheme
                        .colorScheme
                        .error,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        14.dp,
                    ),
            )

            Button(
                onClick = onRetry,
                modifier =
                    Modifier.fillMaxWidth(),
            ) {
                Text("다시 시도")
            }
        }
    }
}

@Composable
private fun MissingScheduleCard(
    count: Int,
) {
    Surface(
        modifier =
            Modifier.fillMaxWidth(),
        color =
            MaterialTheme
                .colorScheme
                .secondaryContainer,
        shape =
            MaterialTheme
                .shapes
                .medium,
    ) {
        Text(
            text =
                "담당 환자 ${count}명의 승인 일정을 불러오지 못했습니다. 조회된 일정은 계속 표시됩니다.",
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

@Composable
private fun ScheduleSummaryCard(
    patientCount: Int,
    eventCount: Int,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
        colors =
            CardDefaults
                .cardColors(
                    containerColor =
                        MaterialTheme
                            .colorScheme
                            .surface,
                ),
        elevation =
            CardDefaults
                .cardElevation(
                    defaultElevation =
                        0.dp,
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
                Modifier.padding(
                    16.dp,
                ),
        ) {
            Text(
                text = "이번 주 일정",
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
                        5.dp,
                    ),
            )

            Text(
                text =
                    "담당 환자 ${patientCount}명 · 일정 ${eventCount}건",
                color =
                    CareSoftPrimary,
                fontWeight =
                    FontWeight.SemiBold,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        5.dp,
                    ),
            )

            Text(
                text =
                    "요일을 누르면 해당 날짜의 상세 일정을 확인할 수 있습니다.",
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
private fun EmptyScheduleCard(
    message: String,
) {
    Card(
        modifier =
            Modifier.fillMaxWidth(),
    ) {
        Text(
            text = message,
            modifier =
                Modifier
                    .fillMaxWidth()
                    .padding(
                        vertical = 32.dp,
                        horizontal = 20.dp,
                    ),
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
        )
    }
}

@Composable
private fun ScheduleDateSection(
    section:
        CaregiverScheduleDateSection,
    onSelectEvent:
        (CaregiverScheduleEvent) -> Unit,
) {
    val isToday =
        section.date ==
            LocalDate.now()

    var isExpanded by
        rememberSaveable(
            section.date.toString(),
        ) {
            mutableStateOf(
                isToday,
            )
        }

    Card(
        modifier =
            Modifier.fillMaxWidth(),
        colors =
            CardDefaults
                .cardColors(
                    containerColor =
                        MaterialTheme
                            .colorScheme
                            .surface,
                ),
        elevation =
            CardDefaults
                .cardElevation(
                    defaultElevation =
                        0.dp,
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
                Modifier.fillMaxWidth(),
        ) {
            Surface(
                onClick = {
                    isExpanded =
                        !isExpanded
                },
                color =
                    if (isToday) {
                        CareTodayHeader
                    } else {
                        CareScheduleHeader
                    },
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
                        Row(
                            verticalAlignment =
                                Alignment
                                    .CenterVertically,
                        ) {
                            Text(
                                text =
                                    section
                                        .date
                                        .format(
                                            dayTitleFormatter,
                                        ),
                                style =
                                    MaterialTheme
                                        .typography
                                        .titleMedium,
                                fontWeight =
                                    FontWeight.Bold,
                            )

                            if (isToday) {
                                Text(
                                    text = "  오늘",
                                    color =
                                        CareSoftPrimary,
                                    style =
                                        MaterialTheme
                                            .typography
                                            .labelMedium,
                                    fontWeight =
                                        FontWeight.Bold,
                                )
                            }
                        }

                        Spacer(
                            modifier =
                                Modifier.height(
                                    3.dp,
                                ),
                        )

                        Text(
                            text =
                                "일정 ${section.events.size}개",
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
                            if (isExpanded) {
                                "▲"
                            } else {
                                "▼"
                            },
                        color =
                            CareSoftPrimary,
                        fontWeight =
                            FontWeight.Bold,
                    )
                }
            }

            if (isExpanded) {
                HorizontalDivider()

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
                    if (
                        section.events
                            .isEmpty()
                    ) {
                        Text(
                            text =
                                "등록된 케어 일정이 없습니다.",
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                            modifier =
                                Modifier.padding(
                                    vertical =
                                        8.dp,
                                ),
                        )
                    } else {
                        section.events.forEach {
                            event ->

                            ScheduleEventCard(
                                event = event,
                                onClick = {
                                    onSelectEvent(
                                        event,
                                    )
                                },
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ScheduleEventCard(
    event: CaregiverScheduleEvent,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        modifier =
            Modifier.fillMaxWidth(),
        shape =
            MaterialTheme
                .shapes
                .medium,
        color =
            MaterialTheme
                .colorScheme
                .surface,
        contentColor =
            MaterialTheme
                .colorScheme
                .onSurface,
        tonalElevation = 0.dp,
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
                Modifier.padding(
                    14.dp,
                ),
        ) {
            Text(
                text =
                    formatTimeRange(
                        startTime =
                            event.startTime,
                        endTime =
                            event.endTime,
                    ),
                color =
                    CareSoftPrimary,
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
                text = event.patientName,
                style =
                    MaterialTheme
                        .typography
                        .labelLarge,
                color =
                    MaterialTheme
                        .colorScheme
                        .secondary,
                fontWeight =
                    FontWeight.SemiBold,
            )

            Spacer(
                modifier =
                    Modifier.height(
                        4.dp,
                    ),
            )

            Text(
                text = event.title,
                style =
                    MaterialTheme
                        .typography
                        .titleSmall,
                fontWeight =
                    FontWeight.Bold,
            )

            event.category
                ?.let {
                    category ->

                    Spacer(
                        modifier =
                            Modifier.height(
                                5.dp,
                            ),
                    )

                    Text(
                        text =
                            "분류: $category",
                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                    )
                }

            event.priority
                ?.let {
                    priority ->

                    Spacer(
                        modifier =
                            Modifier.height(
                                3.dp,
                            ),
                    )

                    Text(
                        text =
                            "우선순위: $priority",
                        style =
                            MaterialTheme
                                .typography
                                .bodySmall,
                        color =
                            MaterialTheme
                                .colorScheme
                                .secondary,
                    )
                }
        }
    }
}

@Composable
private fun ScheduleEventDetailDialog(
    event: CaregiverScheduleEvent,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest =
            onDismiss,
        title = {
            Text(
                text = event.title,
            )
        },
        text = {
            Column(
                modifier =
                    Modifier.verticalScroll(
                        rememberScrollState(),
                    ),
            ) {
                ScheduleInfoRow(
                    label = "환자",
                    value =
                        event.patientName,
                )

                ScheduleInfoRow(
                    label = "날짜",
                    value =
                        event.date.format(
                            detailDateFormatter,
                        ),
                )

                ScheduleInfoRow(
                    label = "시간",
                    value =
                        formatTimeRange(
                            startTime =
                                event.startTime,
                            endTime =
                                event.endTime,
                        ),
                )

                ScheduleInfoRow(
                    label = "분류",
                    value =
                        event.category
                            ?: "-",
                )

                ScheduleInfoRow(
                    label = "우선순위",
                    value =
                        event.priority
                            ?: "-",
                )

                event.detail
                    ?.let {
                        detail ->

                        Spacer(
                            modifier =
                                Modifier.height(
                                    14.dp,
                                ),
                        )

                        Text(
                            text = "일정 내용",
                            fontWeight =
                                FontWeight.Bold,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(
                                    5.dp,
                                ),
                        )

                        Text(
                            text = detail,
                        )
                    }

                event.reason
                    ?.let {
                        reason ->

                        Spacer(
                            modifier =
                                Modifier.height(
                                    14.dp,
                                ),
                        )

                        Text(
                            text = "수행 참고사항",
                            fontWeight =
                                FontWeight.Bold,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .primary,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(
                                    5.dp,
                                ),
                        )

                        Text(
                            text = reason,
                        )
                    }
            }
        },
        confirmButton = {
            TextButton(
                onClick =
                    onDismiss,
            ) {
                Text("닫기")
            }
        },
    )
}

@Composable
private fun ScheduleInfoRow(
    label: String,
    value: String,
) {
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(
                    vertical = 5.dp,
                ),
        horizontalArrangement =
            Arrangement.SpaceBetween,
        verticalAlignment =
            Alignment.Top,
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
                FontWeight.SemiBold,
        )
    }
}

private fun formatWeekTitle(
    weekStart: LocalDate,
): String {
    val weekEnd =
        weekStart.plusDays(6)

    return if (
        weekStart.year ==
        weekEnd.year
    ) {
        if (
            weekStart.month ==
            weekEnd.month
        ) {
            "${weekStart.year}년 " +
                "${weekStart.monthValue}월 " +
                "${weekStart.dayOfMonth}일 - " +
                "${weekEnd.dayOfMonth}일"
        } else {
            "${weekStart.year}년 " +
                "${weekStart.monthValue}월 " +
                "${weekStart.dayOfMonth}일 - " +
                "${weekEnd.monthValue}월 " +
                "${weekEnd.dayOfMonth}일"
        }
    } else {
        "${weekStart.year}년 " +
            "${weekStart.monthValue}월 " +
            "${weekStart.dayOfMonth}일 - " +
            "${weekEnd.year}년 " +
            "${weekEnd.monthValue}월 " +
            "${weekEnd.dayOfMonth}일"
    }
}

private fun formatTimeRange(
    startTime: LocalTime,
    endTime: LocalTime?,
): String {
    val startText =
        formatKoreanTime(
            startTime,
        )

    return if (endTime == null) {
        startText
    } else {
        "$startText - " +
            formatKoreanTime(
                endTime,
            )
    }
}

private fun formatKoreanTime(
    time: LocalTime,
): String {
    val period =
        if (time.hour < 12) {
            "오전"
        } else {
            "오후"
        }

    val displayHour =
        when (val hour = time.hour % 12) {
            0 -> 12
            else -> hour
        }

    val minute =
        time.minute
            .toString()
            .padStart(
                length = 2,
                padChar = '0',
            )

    return "$period $displayHour:$minute"
}