package com.domandev.kscp.feature.notification

import com.domandev.kscp.data.repository.InAppNotification

enum class NotificationFilter {
    ALL,
    UNREAD,
    ASSIGNMENT,
    AI_PLAN,
    CARE_RECORD,
    SYSTEM,
}

data class NotificationUiState(
    val items:
        List<InAppNotification> =
        emptyList(),

    val total:
        Int = 0,

    val unreadCount:
        Int = 0,

    val selectedFilter:
        NotificationFilter =
        NotificationFilter.ALL,

    val selectedNotificationId:
        String? = null,

    val isLoading:
        Boolean = false,

    val isRefreshing:
        Boolean = false,

    val isMarkingAllRead:
        Boolean = false,

    val errorMessage:
        String? = null,
) {
    val selectedNotification:
        InAppNotification?
        get() =
            items.firstOrNull {
                it.id ==
                    selectedNotificationId
            }

    val visibleItems:
        List<InAppNotification>
        get() =
            when (
                selectedFilter
            ) {
                NotificationFilter.ALL ->
                    items

                NotificationFilter.UNREAD ->
                    items.filter {
                        !it.isRead
                    }

                NotificationFilter.ASSIGNMENT ->
                    items.filter {
                        it.category ==
                            "ASSIGNMENT"
                    }

                NotificationFilter.AI_PLAN ->
                    items.filter {
                        it.category ==
                            "AI_PLAN"
                    }

                NotificationFilter.CARE_RECORD ->
                    items.filter {
                        it.category ==
                            "CARE_RECORD"
                    }

                NotificationFilter.SYSTEM ->
                    items.filter {
                        it.category ==
                            "SYSTEM"
                    }
            }
}