package com.domandev.kscp.data.repository

import com.domandev.kscp.data.remote.api.NotificationApi
import com.domandev.kscp.data.remote.dto.InAppNotificationDto
import kotlinx.serialization.json.JsonObject

data class InAppNotification(
    val id:
        String,

    val notificationType:
        String,

    val category:
        String,

    val priority:
        String,

    val title:
        String,

    val description:
        String,

    val actionUrl:
        String,

    val payload:
        JsonObject,

    val isRead:
        Boolean,

    val readAt:
        String?,

    val createdAt:
        String,
)

data class InAppNotificationList(
    val items:
        List<InAppNotification>,

    val total:
        Int,

    val unreadCount:
        Int,
)

class NotificationRepository(
    private val notificationApi:
        NotificationApi,
) {

    suspend fun getNotifications():
        InAppNotificationList {

        val response =
            notificationApi
                .getNotifications(
                    limit =
                        100,
                )

        return InAppNotificationList(
            items =
                response.items
                    .map {
                        it.toDomain()
                    },

            total =
                response.total,

            unreadCount =
                response.unreadCount,
        )
    }

    suspend fun markRead(
        notificationId:
            String,
    ): InAppNotification {

        return notificationApi
            .markNotificationRead(
                notificationId =
                    notificationId,
            )
            .toDomain()
    }

    suspend fun markAllRead():
        Int {

        return notificationApi
            .markAllNotificationsRead()
            .updatedCount
    }
}

private fun InAppNotificationDto.toDomain():
    InAppNotification {

    return InAppNotification(
        id =
            id,

        notificationType =
            notificationType,

        category =
            category,

        priority =
            priority,

        title =
            title.trim(),

        description =
            description.trim(),

        actionUrl =
            actionUrl,

        payload =
            payload,

        isRead =
            isRead,

        readAt =
            readAt,

        createdAt =
            createdAt,
    )
}