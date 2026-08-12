package com.domandev.kscp.data.remote.dto

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

@Serializable
data class InAppNotificationDto(
    val id:
        String,

    @SerialName("recipient_user_id")
    val recipientUserId:
        String,

    @SerialName("actor_user_id")
    val actorUserId:
        String? = null,

    @SerialName("notification_type")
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

    @SerialName("action_url")
    val actionUrl:
        String,

    val payload:
        JsonObject =
        JsonObject(
            emptyMap(),
        ),

    @SerialName("is_read")
    val isRead:
        Boolean,

    @SerialName("read_at")
    val readAt:
        String? = null,

    @SerialName("created_at")
    val createdAt:
        String,

    @SerialName("updated_at")
    val updatedAt:
        String,
)

@Serializable
data class InAppNotificationListDto(
    val items:
        List<InAppNotificationDto> =
        emptyList(),

    val total:
        Int = 0,

    @SerialName("unread_count")
    val unreadCount:
        Int = 0,
)

@Serializable
data class InAppNotificationMarkAllReadDto(
    @SerialName("updated_count")
    val updatedCount:
        Int = 0,
)