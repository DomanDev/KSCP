package com.domandev.kscp.feature.notification

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.Alignment
import com.domandev.kscp.ui.components.CareOutlinedCard
import com.domandev.kscp.data.repository.InAppNotification
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

@Composable
fun NotificationScreen(
    uiState:
        NotificationUiState,

    onRefresh:
        () -> Unit,

    onFilterSelect:
        (NotificationFilter) -> Unit,

    onNotificationSelect:
        (String) -> Unit,

    onMarkAllRead:
        () -> Unit,

    onCloseDetail:
        () -> Unit,

    modifier:
        Modifier = Modifier,
) {
    Column(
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
        Row(
            modifier =
                Modifier.fillMaxWidth(),

            horizontalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
        ) {
            Button(
                onClick =
                    onMarkAllRead,

                enabled =
                    uiState.unreadCount >
                    0 &&
                        !uiState
                            .isMarkingAllRead,
            ) {
                Text(
                    "모두 읽음",
                )
            }

            OutlinedButton(
                onClick =
                    onRefresh,

                enabled =
                    !uiState
                        .isRefreshing,
            ) {
                Text(
                    if (
                        uiState
                            .isRefreshing
                    ) {
                        "새로고침 중"
                    } else {
                        "새로고침"
                    },
                )
            }


        }

        Text(
            text =
                "전체 ${uiState.total}건 · 미확인 ${uiState.unreadCount}건",

            fontWeight =
                FontWeight.SemiBold,
        )

        Row(
            modifier =
                Modifier
                    .fillMaxWidth()
                    .horizontalScroll(
                        rememberScrollState(),
                    ),

            horizontalArrangement =
                Arrangement.spacedBy(
                    8.dp,
                ),
        ) {
            NotificationFilter.entries
                .forEach {
                    filter ->

                    FilterChip(
                        selected =
                            uiState
                                .selectedFilter ==
                                filter,

                        onClick = {
                            onFilterSelect(
                                filter,
                            )
                        },

                        label = {
                            Text(
                                filter.label(),
                            )
                        },
                    )
                }
        }

        uiState.errorMessage
            ?.let {
                message ->

                Text(
                    text =
                        message,

                    color =
                        MaterialTheme
                            .colorScheme
                            .error,
                )
            }

        when {
            uiState.isLoading -> {
                CircularProgressIndicator()

                Text(
                    "알림을 불러오는 중입니다.",
                )
            }

            uiState.visibleItems
                .isEmpty() -> {

                Text(
                    text =
                        "표시할 알림이 없습니다.",

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )
            }

            else -> {
                LazyColumn(
                    modifier =
                        Modifier.fillMaxSize(),

                    verticalArrangement =
                        Arrangement.spacedBy(
                            10.dp,
                        ),
                ) {
                    items(
                        items =
                            uiState
                                .visibleItems,

                        key = {
                            it.id
                        },
                    ) {
                        notification ->

                        NotificationCard(
                            notification =
                                notification,

                            onClick = {
                                onNotificationSelect(
                                    notification.id,
                                )
                            },
                        )
                    }
                }
            }
        }
    }

    uiState.selectedNotification
        ?.let {
            notification ->

            NotificationDetailDialog(
                notification =
                    notification,

                onDismiss =
                    onCloseDetail,
            )
        }
}

@Composable
private fun NotificationCard(
    notification:
        InAppNotification,

    onClick:
        () -> Unit,
) {
    CareOutlinedCard(
        onClick =
            onClick,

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
            Row(
                modifier =
                    Modifier.fillMaxWidth(),

                horizontalArrangement =
                    Arrangement.spacedBy(
                        10.dp,
                    ),

                verticalAlignment =
                    Alignment.Top,
            ) {
                Text(
                    text =
                        notification.title,

                    modifier =
                        Modifier.weight(
                            1f,
                        ),

                    maxLines =
                        2,

                    fontWeight =
                        if (
                            notification
                                .isRead
                        ) {
                            FontWeight.Medium
                        } else {
                            FontWeight.Bold
                        },
                )

                if (
                    !notification.isRead
                ) {
                    Text(
                        text =
                            "미확인",

                        maxLines =
                            1,

                        color =
                            MaterialTheme
                                .colorScheme
                                .primary,

                        fontWeight =
                            FontWeight.Bold,
                    )
                }
            }

            Text(
                text =
                    notification.description,

                color =
                    MaterialTheme
                        .colorScheme
                        .onSurfaceVariant,

                maxLines =
                    2,
            )

            Text(
                text =
                    "${notification.category.toCategoryLabel()} · ${notification.priority.toPriorityLabel()} · ${notification.createdAt.toNotificationTime()}",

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
private fun NotificationDetailDialog(
    notification:
        InAppNotification,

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
                    notification.title,

                fontWeight =
                    FontWeight.Bold,
            )
        },

        text = {
            Column(
                verticalArrangement =
                    Arrangement.spacedBy(
                        10.dp,
                    ),
            ) {
                Text(
                    text =
                        "${notification.category.toCategoryLabel()} · ${notification.priority.toPriorityLabel()}",
                )

                Text(
                    text =
                        notification.description,
                )

                Text(
                    text =
                        notification.createdAt
                            .toNotificationTime(),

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

private fun NotificationFilter.label():
    String {

    return when (
        this
    ) {
        NotificationFilter.ALL ->
            "전체"

        NotificationFilter.UNREAD ->
            "미확인"

        NotificationFilter.ASSIGNMENT ->
            "배정"

        NotificationFilter.AI_PLAN ->
            "AI 계획"

        NotificationFilter.CARE_RECORD ->
            "케어 기록"

        NotificationFilter.SYSTEM ->
            "시스템"
    }
}

private fun String.toCategoryLabel():
    String {

    return when (
        this
    ) {
        "ASSIGNMENT" ->
            "배정"

        "AI_PLAN" ->
            "AI 계획"

        "CARE_RECORD" ->
            "케어 기록"

        "SYSTEM" ->
            "시스템"

        else ->
            this
    }
}

private fun String.toPriorityLabel():
    String {

    return when (
        this
    ) {
        "HIGH" ->
            "중요"

        "NORMAL" ->
            "보통"

        "LOW" ->
            "낮음"

        else ->
            this
    }
}

private fun String.toNotificationTime():
    String {

    return try {
        OffsetDateTime
            .parse(
                this,
            )
            .atZoneSameInstant(
                ZoneId.of(
                    "Asia/Seoul",
                ),
            )
            .format(
                DateTimeFormatter
                    .ofPattern(
                        "MM.dd HH:mm",
                        Locale.KOREA,
                    ),
            )
    } catch (
        _: Exception
    ) {
        this
    }
}