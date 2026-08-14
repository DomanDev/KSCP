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
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.Alignment
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.ui.graphics.Color
import com.domandev.kscp.ui.components.CareOutlinedCard
import com.domandev.kscp.data.repository.InAppNotification
import com.domandev.kscp.ui.components.CareDialogActions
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
    canOpenRelated:
        (InAppNotification) -> Boolean,
    onOpenRelated:
        (InAppNotification) -> Unit,
    modifier:
        Modifier = Modifier,
) {
    var showMarkAllReadConfirmDialog
        by rememberSaveable {
            mutableStateOf(
                false,
            )
        }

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
                onClick = {
                    showMarkAllReadConfirmDialog =
                        true
                },

                enabled =
                    uiState.unreadCount >
                    0 &&
                        !uiState
                            .isMarkingAllRead,
            ) {
                Text(
                    if (
                        uiState
                            .isMarkingAllRead
                    ) {
                        "처리 중"
                    } else {
                        "모두 읽음"
                    },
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

    if (
        showMarkAllReadConfirmDialog
    ) {
        AlertDialog(
            onDismissRequest = {
                if (
                    !uiState
                        .isMarkingAllRead
                ) {
                    showMarkAllReadConfirmDialog =
                        false
                }
            },

            title = {
                Text(
                    text =
                        "모든 알림을 읽음 처리할까요?",

                    fontWeight =
                        FontWeight.Bold,
                )
            },

            text = {
                Text(
                    text =
                        "현재 미확인 알림 ${uiState.unreadCount}건이 모두 읽음 상태로 변경됩니다.",
                )
            },

            confirmButton = {
                CareDialogActions(
                    primaryLabel =
                        "모두 읽음",

                    onPrimaryClick = {
                        showMarkAllReadConfirmDialog =
                            false

                        onMarkAllRead()
                    },

                    secondaryLabel =
                        "취소",

                    onSecondaryClick = {
                        showMarkAllReadConfirmDialog =
                            false
                    },

                    primaryEnabled =
                        uiState.unreadCount >
                            0 &&
                            !uiState
                                .isMarkingAllRead,

                    secondaryEnabled =
                        !uiState
                            .isMarkingAllRead,

                    isPrimaryLoading =
                        uiState
                            .isMarkingAllRead,
                )
            },

            dismissButton = {},
        )
    }
    
    uiState.selectedNotification
        ?.let {
            notification ->

            NotificationDetailDialog(
                notification =
                    notification,

                canOpenRelated =
                    canOpenRelated(
                        notification,
                    ),

                onOpenRelated = {
                    onOpenRelated(
                        notification,
                    )
                },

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
                    10.dp,
                ),
        ) {
            Row(
                modifier =
                    Modifier.fillMaxWidth(),

                horizontalArrangement =
                    Arrangement.spacedBy(
                        7.dp,
                    ),

                verticalAlignment =
                    Alignment.CenterVertically,
            ) {
                NotificationOutlinedBadge(
                    label =
                        notification
                            .category
                            .toCategoryLabel(),

                    colors =
                        notification
                            .category
                            .toCategoryBadgeColors(),
                )

                NotificationOutlinedBadge(
                    label =
                        notification
                            .priority
                            .toPriorityLabel(),

                    colors =
                        notification
                            .priority
                            .toPriorityBadgeColors(),
                )

                Text(
                    text =
                        notification
                            .createdAt
                            .toNotificationTime(),

                    modifier =
                        Modifier.weight(
                            1f,
                        ),

                    maxLines =
                        1,

                    style =
                        MaterialTheme
                            .typography
                            .bodySmall,

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )

                NotificationReadBadge(
                    isRead =
                        notification.isRead,
                )
            }

            Text(
                text =
                    notification.title,

                style =
                    MaterialTheme
                        .typography
                        .bodyLarge,

                fontWeight =
                    if (
                        notification.isRead
                    ) {
                        FontWeight.SemiBold
                    } else {
                        FontWeight.Bold
                    },
            )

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
        }
    }
}

private data class NotificationBadgeColors(
    val background:
        Color,

    val border:
        Color,

    val text:
        Color,
)

private fun String.toCategoryBadgeColors():
    NotificationBadgeColors {

    return when (
        trim()
            .uppercase()
    ) {
        "ASSIGNMENT" ->
            NotificationBadgeColors(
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

        "AI_PLAN" ->
            NotificationBadgeColors(
                background =
                    Color(
                        0xFFFAF5FF,
                    ),

                border =
                    Color(
                        0xFFE9D5FF,
                    ),

                text =
                    Color(
                        0xFF7E22CE,
                    ),
            )

        "CARE_RECORD" ->
            NotificationBadgeColors(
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
                        0xFF1D4ED8,
                    ),
            )

        else ->
            NotificationBadgeColors(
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
                        0xFF334155,
                    ),
            )
    }
}

private fun String.toPriorityBadgeColors():
    NotificationBadgeColors {

    return when (
        trim()
            .uppercase()
    ) {
        "HIGH" ->
            NotificationBadgeColors(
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
                        0xFFB91C1C,
                    ),
            )

        "NORMAL" ->
            NotificationBadgeColors(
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
                        0xFF475569,
                    ),
            )

        else ->
            NotificationBadgeColors(
                background =
                    Color.White,

                border =
                    Color(
                        0xFFE2E8F0,
                    ),

                text =
                    Color(
                        0xFF94A3B8,
                    ),
            )
    }
}

@Composable
private fun NotificationOutlinedBadge(
    label:
        String,

    colors:
        NotificationBadgeColors,
) {
    Surface(
        color =
            colors.background,

        contentColor =
            colors.text,

        shape =
            RoundedCornerShape(
                7.dp,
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

            fontWeight =
                FontWeight.SemiBold,

            color =
                colors.text,
        )
    }
}

@Composable
private fun NotificationReadBadge(
    isRead:
        Boolean,
) {
    val background =
        if (
            isRead
        ) {
            Color(
                0xFFF1F5F9,
            )
        } else {
            Color(
                0xFFFFF0E7,
            )
        }

    val textColor =
        if (
            isRead
        ) {
            Color(
                0xFF94A3B8,
            )
        } else {
            Color(
                0xFFB85C3D,
            )
        }

    Surface(
        color =
            background,

        contentColor =
            textColor,

        shape =
            RoundedCornerShape(
                999.dp,
            ),
    ) {
        Text(
            text =
                if (
                    isRead
                ) {
                    "읽음"
                } else {
                    "미확인"
                },

            modifier =
                Modifier.padding(
                    horizontal =
                        10.dp,

                    vertical =
                        4.dp,
                ),

            style =
                MaterialTheme
                    .typography
                    .labelSmall,

            fontWeight =
                FontWeight.SemiBold,

            color =
                textColor,

            maxLines =
                1,
        )
    }
}

@Composable
private fun NotificationDetailDialog(
    notification:
        InAppNotification,

    canOpenRelated:
        Boolean,

    onOpenRelated:
        () -> Unit,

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
                        12.dp,
                    ),
            ) {
                Row(
                    modifier =
                        Modifier.fillMaxWidth(),

                    horizontalArrangement =
                        Arrangement.spacedBy(
                            7.dp,
                        ),

                    verticalAlignment =
                        Alignment.CenterVertically,
                ) {
                    NotificationOutlinedBadge(
                        label =
                            notification
                                .category
                                .toCategoryLabel(),

                        colors =
                            notification
                                .category
                                .toCategoryBadgeColors(),
                    )

                    NotificationOutlinedBadge(
                        label =
                            notification
                                .priority
                                .toPriorityLabel(),

                        colors =
                            notification
                                .priority
                                .toPriorityBadgeColors(),
                    )

                    Box(
                        modifier =
                            Modifier.weight(
                                1f,
                            ),
                    )

                    NotificationReadBadge(
                        isRead =
                            notification.isRead,
                    )
                }

                Text(
                    text =
                        notification.description,

                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )

                Text(
                    text =
                        notification
                            .createdAt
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
            if (
                canOpenRelated
            ) {
                CareDialogActions(
                    primaryLabel =
                        "관련 화면 열기",

                    onPrimaryClick =
                        onOpenRelated,

                    secondaryLabel =
                        "닫기",

                    onSecondaryClick =
                        onDismiss,
                )
            } else {
                TextButton(
                    onClick =
                        onDismiss,
                ) {
                    Text(
                        "닫기",
                    )
                }
            }
        },

        dismissButton = {},
    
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