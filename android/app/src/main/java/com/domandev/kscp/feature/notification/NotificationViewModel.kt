package com.domandev.kscp.feature.notification

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.domandev.kscp.data.repository.NotificationRepository
import java.io.IOException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import retrofit2.HttpException

class NotificationViewModel(
    private val repository:
        NotificationRepository,
) : ViewModel() {

    private val _uiState =
        MutableStateFlow(
            NotificationUiState(),
        )

    val uiState:
        StateFlow<NotificationUiState> =
        _uiState.asStateFlow()

    init {
        loadNotifications(
            initial =
                true,
        )

        startPolling()
    }

    fun refresh() {
        loadNotifications(
            initial =
                false,
        )
    }

    fun selectFilter(
        filter:
            NotificationFilter,
    ) {
        _uiState.update {
            it.copy(
                selectedFilter =
                    filter,
            )
        }
    }

    fun selectNotification(
        notificationId:
            String,
    ) {
        val notification =
            _uiState.value.items
                .firstOrNull {
                    it.id ==
                        notificationId
                }
                ?: return

        _uiState.update {
            it.copy(
                selectedNotificationId =
                    notificationId,
            )
        }

        if (
            !notification.isRead
        ) {
            markRead(
                notificationId,
            )
        }
    }

    fun closeNotificationDetail() {
        _uiState.update {
            it.copy(
                selectedNotificationId =
                    null,
            )
        }
    }

    fun markAllRead() {
        val state =
            _uiState.value

        if (
            state.unreadCount ==
            0 ||
            state.isMarkingAllRead
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isMarkingAllRead =
                        true,

                    errorMessage =
                        null,
                )
            }

            try {
                repository
                    .markAllRead()

                _uiState.update {
                    state ->

                    state.copy(
                        items =
                            state.items
                                .map {
                                    item ->

                                    item.copy(
                                        isRead =
                                            true,
                                    )
                                },

                        unreadCount =
                            0,

                        isMarkingAllRead =
                            false,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isMarkingAllRead =
                            false,

                        errorMessage =
                            exception
                                .toNotificationMessage(),
                    )
                }

                refresh()
            }
        }
    }

    private fun markRead(
        notificationId:
            String,
    ) {
        viewModelScope.launch {
            try {
                val updated =
                    repository
                        .markRead(
                            notificationId =
                                notificationId,
                        )

                _uiState.update {
                    state ->

                    val previous =
                        state.items
                            .firstOrNull {
                                item ->

                                item.id ==
                                    notificationId
                            }

                    state.copy(
                        items =
                            state.items
                                .map {
                                    item ->

                                    if (
                                        item.id ==
                                        updated.id
                                    ) {
                                        updated
                                    } else {
                                        item
                                    }
                                },

                        unreadCount =
                            if (
                                previous !=
                                null &&
                                !previous.isRead
                            ) {
                                maxOf(
                                    0,
                                    state.unreadCount -
                                        1,
                                )
                            } else {
                                state.unreadCount
                            },
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        errorMessage =
                            "읽음 상태를 저장하지 못했습니다.",
                    )
                }

                refresh()
            }
        }
    }

    private fun loadNotifications(
        initial:
            Boolean,
    ) {
        val state =
            _uiState.value

        if (
            state.isLoading ||
            state.isRefreshing
        ) {
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isLoading =
                        initial,

                    isRefreshing =
                        !initial,

                    errorMessage =
                        null,
                )
            }

            try {
                val result =
                    repository
                        .getNotifications()

                _uiState.update {
                    it.copy(
                        items =
                            result.items,

                        total =
                            result.total,

                        unreadCount =
                            result.unreadCount,

                        isLoading =
                            false,

                        isRefreshing =
                            false,
                    )
                }
            } catch (
                exception: Exception
            ) {
                _uiState.update {
                    it.copy(
                        isLoading =
                            false,

                        isRefreshing =
                            false,

                        errorMessage =
                            exception
                                .toNotificationMessage(),
                    )
                }
            }
        }
    }

    private fun startPolling() {
        viewModelScope.launch {
            while (
                isActive
            ) {
                delay(
                    30_000L,
                )

                loadNotifications(
                    initial =
                        false,
                )
            }
        }
    }

    private fun Exception
        .toNotificationMessage():
        String {

        return when (
            this
        ) {
            is IOException ->
                "알림을 불러올 수 없습니다. 인터넷 연결을 확인해 주세요."

            is HttpException ->
                when (
                    code()
                ) {
                    401, 403 ->
                        "알림을 확인할 권한이 없거나 로그인 정보가 만료되었습니다."

                    else ->
                        "알림을 불러오지 못했습니다."
                }

            else ->
                "알림을 불러오는 중 오류가 발생했습니다."
        }
    }

    class Factory(
        private val repository:
            NotificationRepository,
    ) : ViewModelProvider.Factory {

        @Suppress(
            "UNCHECKED_CAST",
        )
        override fun <T : ViewModel>
            create(
                modelClass:
                    Class<T>,
            ): T {

            if (
                modelClass
                    .isAssignableFrom(
                        NotificationViewModel::
                            class.java,
                    )
            ) {
                return NotificationViewModel(
                    repository =
                        repository,
                ) as T
            }

            throw IllegalArgumentException(
                "Unknown ViewModel class: ${modelClass.name}",
            )
        }
    }
}