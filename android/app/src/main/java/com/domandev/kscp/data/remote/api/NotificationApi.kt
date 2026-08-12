package com.domandev.kscp.data.remote.api

import com.domandev.kscp.data.remote.dto.InAppNotificationDto
import com.domandev.kscp.data.remote.dto.InAppNotificationListDto
import com.domandev.kscp.data.remote.dto.InAppNotificationMarkAllReadDto
import retrofit2.http.GET
import retrofit2.http.PATCH
import retrofit2.http.Path
import retrofit2.http.Query

interface NotificationApi {

    @GET(
        "api/in-app-notifications",
    )
    suspend fun getNotifications(
        @Query("limit")
        limit:
            Int = 100,

        @Query("category")
        category:
            String? = null,

        @Query("unread_only")
        unreadOnly:
            Boolean = false,
    ): InAppNotificationListDto

    @PATCH(
        "api/in-app-notifications/{notificationId}/read",
    )
    suspend fun markNotificationRead(
        @Path("notificationId")
        notificationId:
            String,
    ): InAppNotificationDto

    @PATCH(
        "api/in-app-notifications/read-all",
    )
    suspend fun markAllNotificationsRead():
        InAppNotificationMarkAllReadDto
}