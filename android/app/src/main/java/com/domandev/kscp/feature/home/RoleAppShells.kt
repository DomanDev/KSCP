package com.domandev.kscp.feature.home

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Menu
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AuthRepository
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.feature.assignment.CaregiverAssignmentsScreen
import com.domandev.kscp.feature.profile.CaregiverProfileHubScreen
import com.domandev.kscp.feature.profile.ProfileScreen
import com.domandev.kscp.feature.schedule.CaregiverScheduleScreen
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.feature.record.CaregiverRecordHubScreen
import com.domandev.kscp.feature.guardianpatient.GuardianPatientsScreen
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.feature.guardiancaregiver.GuardianCaregiversScreen
import com.domandev.kscp.feature.guardianaiplan.GuardianAiScheduleScreen
import com.domandev.kscp.data.repository.NotificationRepository
import com.domandev.kscp.feature.notification.NotificationScreen
import com.domandev.kscp.feature.notification.NotificationViewModel
import kotlinx.coroutines.launch

private data class RoleTab(
    val id: String,
    val label: String,
    val shortLabel: String,
    val pageTitle: String,
)

private val guardianTabs =
    listOf(
        RoleTab(
            id = "home",
            label = "홈",
            shortLabel = "홈",
            pageTitle = "홈",
        ),
        RoleTab(
            id = "patients",
            label = "환자",
            shortLabel = "환",
            pageTitle = "환자 관리",
        ),
        RoleTab(
            id = "care-plan",
            label = "케어계획",
            shortLabel = "계",
            pageTitle = "AI 케어 계획",
        ),
        RoleTab(
            id = "caregivers",
            label = "간병인",
            shortLabel = "간",
            pageTitle = "간병인 배정",
        ),
        RoleTab(
            id = "profile",
            label = "내 정보",
            shortLabel = "나",
            pageTitle = "내 정보",
        ),
    )

private val caregiverTabs =
    listOf(
        RoleTab(
            id = "home",
            label = "홈",
            shortLabel = "홈",
            pageTitle = "홈",
        ),
        RoleTab(
            id = "requests",
            label = "요청",
            shortLabel = "요",
            pageTitle = "배정 요청",
        ),
        RoleTab(
            id = "schedule",
            label = "일정",
            shortLabel = "일",
            pageTitle = "내 일정",
        ),
        RoleTab(
            id = "records",
            label = "기록",
            shortLabel = "기",
            pageTitle = "돌봄 기록",
        ),
        RoleTab(
            id = "profile",
            label = "내 정보",
            shortLabel = "나",
            pageTitle = "내 정보",
        ),
    )

@Composable
fun GuardianAppShell(
    user: UserDto,
    authRepository: AuthRepository,
    guardianPatientRepository:  GuardianPatientRepository,
    guardianSurveyRepository:    GuardianSurveyRepository,
    guardianCaregiverRepository: GuardianCaregiverRepository,
    notificationRepository: NotificationRepository,
    onUserUpdated: (UserDto) -> Unit,
    onLogout: () -> Unit,
) {
    var selectedTab by
        rememberSaveable {
            mutableStateOf("home")
        }

    var showNotifications
        by rememberSaveable {
            mutableStateOf(
                false,
            )
        }

    val notificationViewModel:
        NotificationViewModel =
        viewModel(
            factory =
                NotificationViewModel
                    .Factory(
                        repository =
                            notificationRepository,
                    ),
        )

    val notificationUiState =
        notificationViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    RoleScaffold(
        roleLabel =
            "보호자",

        tabs =
            guardianTabs,

        selectedTab =
            selectedTab,

        unreadNotificationCount =
            notificationUiState
                .unreadCount,

        pageTitleOverride =
            if (
                showNotifications
            ) {
                "알림"
            } else {
                null
            },

        onTabSelected = {
            selectedTab =
                it

            showNotifications =
                false
        },

        onNotificationClick = {
            showNotifications =
                true

            notificationViewModel
                .refresh()
        },
    ) {
        modifier ->

        if (
            showNotifications
        ) {
            NotificationScreen(
                uiState =
                    notificationUiState,

                onRefresh =
                    notificationViewModel::
                        refresh,

                onFilterSelect =
                    notificationViewModel::
                        selectFilter,

                onNotificationSelect =
                    notificationViewModel::
                        selectNotification,

                onMarkAllRead =
                    notificationViewModel::
                        markAllRead,

                onCloseDetail =
                    notificationViewModel::
                        closeNotificationDetail,

                onBack = {
                    showNotifications =
                        false
                },

                modifier =
                    modifier,
            )

            return@RoleScaffold
        }

        when (
            selectedTab
        ) {
            "home" ->
                GuardianHomeScreen(
                    user =
                        user,

                    patientRepository =
                        guardianPatientRepository,

                    caregiverRepository =
                        guardianCaregiverRepository,

                    onNavigate = {
                        tabId ->

                        selectedTab =
                            tabId
                    },

                    modifier =
                        modifier,
                )
                
            "patients" ->
                GuardianPatientsScreen(
                    patientRepository =
                        guardianPatientRepository,
                    surveyRepository =
                        guardianSurveyRepository,
                    modifier = modifier,
                )

            "care-plan" ->
                GuardianAiScheduleScreen(
                    patientRepository =
                        guardianPatientRepository,
                    surveyRepository =
                        guardianSurveyRepository,
                    modifier =
                        modifier,
                )

            "caregivers" ->
                GuardianCaregiversScreen(
                    repository =
                        guardianCaregiverRepository,

                    patientRepository =
                        guardianPatientRepository,

                    surveyRepository =
                        guardianSurveyRepository,

                    modifier =
                        modifier,
                )

            "profile" ->
                ProfileScreen(
                    user = user,
                    roleLabel = "보호자",
                    authRepository =
                        authRepository,
                    onUserUpdated =
                        onUserUpdated,
                    onLogout = onLogout,
                    modifier = modifier,
                )
        }
    }
}

@Composable
fun CaregiverAppShell(
    user: UserDto,
    authRepository: AuthRepository,
    caregiverRepository: CaregiverRepository,
    assignmentRepository: CaregiverAssignmentRepository,
    patientRepository:CaregiverPatientRepository,
    careRecordRepository: CaregiverCareRecordRepository,
    notificationRepository: NotificationRepository,
    onUserUpdated: (UserDto) -> Unit,
    onLogout: () -> Unit,
) {
    var selectedTab by
        rememberSaveable {
            mutableStateOf("home")
        }

    var showNotifications
        by rememberSaveable {
            mutableStateOf(
                false,
            )
        }

    val notificationViewModel:
        NotificationViewModel =
        viewModel(
            factory =
                NotificationViewModel
                    .Factory(
                        repository =
                            notificationRepository,
                    ),
        )

    val notificationUiState =
        notificationViewModel
            .uiState
            .collectAsStateWithLifecycle()
            .value

    RoleScaffold(
        roleLabel = "간병인",
        tabs = caregiverTabs,
        selectedTab = selectedTab,
        unreadNotificationCount =
            notificationUiState.unreadCount,
        onTabSelected = {
            selectedTab =
                it

            showNotifications =
                false
        },
        onNotificationClick = {
            showNotifications =
                true

            notificationViewModel
                .refresh()
        },
        pageTitleOverride =
            if (
                showNotifications
            ) {
                "알림"
            } else {
                null
            },
    ) { modifier ->

        if (
            showNotifications
        ) {
            NotificationScreen(
                uiState =
                    notificationUiState,

                onRefresh =
                    notificationViewModel::
                        refresh,

                onFilterSelect =
                    notificationViewModel::
                        selectFilter,

                onNotificationSelect =
                    notificationViewModel::
                        selectNotification,

                onMarkAllRead =
                    notificationViewModel::
                        markAllRead,

                onCloseDetail =
                    notificationViewModel::
                        closeNotificationDetail,

                onBack = {
                    showNotifications =
                        false
                },

                modifier =
                    modifier,
            )

            return@RoleScaffold
        }

        when (selectedTab) {
            "home" ->
                CaregiverHomeScreen(
                    user =
                        user,

                    assignmentRepository =
                        assignmentRepository,

                    careRecordRepository =
                        careRecordRepository,

                    onNavigate = {
                        tabId ->

                        selectedTab =
                            tabId
                    },

                    modifier =
                        modifier,
                )

            "requests" ->
                CaregiverAssignmentsScreen(
                    assignmentRepository =
                        assignmentRepository,
                    patientRepository =
                        patientRepository,
                    modifier = modifier,
                )

            "schedule" ->
                CaregiverScheduleScreen(
                    assignmentRepository =
                        assignmentRepository,
                    modifier = modifier,
                )

            "records" ->
                CaregiverRecordHubScreen(
                    assignmentRepository =
                        assignmentRepository,
                    patientRepository =
                        patientRepository,
                    careRecordRepository =
                        careRecordRepository,
                    modifier =
                        modifier,
                )

            "profile" ->
                CaregiverProfileHubScreen(
                    user = user,
                    authRepository =
                        authRepository,
                    caregiverRepository =
                        caregiverRepository,
                    onUserUpdated =
                        onUserUpdated,
                    onLogout = onLogout,
                    modifier = modifier,
                )
        }
    }
}

@OptIn(
    ExperimentalMaterial3Api::class,
)
@Composable
private fun RoleScaffold(
    roleLabel:
        String,
    tabs:
        List<RoleTab>,
    selectedTab:
        String,
    unreadNotificationCount:
        Int,
    pageTitleOverride:
        String? = null,
    onTabSelected: (String) -> Unit,
    onNotificationClick: () -> Unit,
    content:
        @Composable (Modifier) -> Unit,
) {
    val drawerState =
        rememberDrawerState(
            initialValue =
                DrawerValue.Closed,
        )

    val coroutineScope =
        rememberCoroutineScope()

    val currentTab =
        tabs.firstOrNull {
            it.id ==
                selectedTab
        }
            ?: tabs.first()

    val currentPageTitle =
        pageTitleOverride
            ?: currentTab
                .pageTitle

    ModalNavigationDrawer(
        drawerState = drawerState,
        drawerContent = {
            ModalDrawerSheet(
                drawerContainerColor =
                    MaterialTheme
                        .colorScheme
                        .surface,
                drawerContentColor =
                    MaterialTheme
                        .colorScheme
                        .onSurface,
            ) {
                Spacer(
                    modifier =
                        Modifier.height(
                            28.dp,
                        ),
                )

                Text(
                    text = "CareAdvisor",
                    modifier =
                        Modifier.padding(
                            horizontal = 24.dp,
                        ),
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

                Spacer(
                    modifier =
                        Modifier.height(
                            5.dp,
                        ),
                )

                Text(
                    text = "$roleLabel 메뉴",
                    modifier =
                        Modifier.padding(
                            horizontal = 24.dp,
                        ),
                    color =
                        MaterialTheme
                            .colorScheme
                            .onSurfaceVariant,
                )

                HorizontalDivider(
                    modifier =
                        Modifier.padding(
                            vertical = 18.dp,
                        ),
                    color =
                        MaterialTheme
                            .colorScheme
                            .outlineVariant,
                )

                tabs.forEach {
                    tab ->

                    NavigationDrawerItem(
                        label = {
                            Text(
                                text =
                                    tab.pageTitle,
                            )
                        },
                        icon = {
                            Text(
                                text =
                                    tab.shortLabel,
                                fontWeight =
                                    FontWeight.Bold,
                            )
                        },
                        selected =
                            selectedTab ==
                                tab.id,
                        onClick = {
                            onTabSelected(
                                tab.id,
                            )

                            coroutineScope.launch {
                                drawerState.close()
                            }
                        },
                        colors =
                            NavigationDrawerItemDefaults
                                .colors(
                                    selectedContainerColor =
                                        MaterialTheme
                                            .colorScheme
                                            .primaryContainer,
                                    selectedIconColor =
                                        MaterialTheme
                                            .colorScheme
                                            .primary,
                                    selectedTextColor =
                                        MaterialTheme
                                            .colorScheme
                                            .onPrimaryContainer,
                                    unselectedContainerColor =
                                        Color.Transparent,
                                    unselectedIconColor =
                                        MaterialTheme
                                            .colorScheme
                                            .onSurfaceVariant,
                                    unselectedTextColor =
                                        MaterialTheme
                                            .colorScheme
                                            .onSurface,
                                ),
                        modifier =
                            Modifier.padding(
                                horizontal = 12.dp,
                            ),
                    )
                }
            }
        },
    ) {
        Scaffold(
            modifier =
                Modifier.fillMaxSize(),
            containerColor =
                MaterialTheme
                    .colorScheme
                    .background,
            topBar = {
                CenterAlignedTopAppBar(
                    title = {
                        Text(
                            text =
                                "CareAdvisor",
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .primary,
                            fontWeight =
                                FontWeight.Bold,
                        )
                    },
                    navigationIcon = {
                        IconButton(
                            onClick = {
                                coroutineScope.launch {
                                    drawerState.open()
                                }
                            },
                        ) {
                            Icon(
                                imageVector =
                                    Icons.Default.Menu,
                                contentDescription =
                                    "메뉴 열기",
                            )
                        }
                    },
                    actions = {
                        IconButton(
                            onClick =
                                onNotificationClick,
                        ) {
                            BadgedBox(
                                badge = {
                                    if (
                                        unreadNotificationCount >
                                        0
                                    ) {
                                        Badge {
                                            Text(
                                                text =
                                                    if (
                                                        unreadNotificationCount >
                                                        99
                                                    ) {
                                                        "99+"
                                                    } else {
                                                        unreadNotificationCount
                                                            .toString()
                                                    },
                                            )
                                        }
                                    }
                                },
                            ) {
                                Icon(
                                    imageVector =
                                        Icons.Outlined
                                            .Notifications,
                                    contentDescription =
                                        "알림",
                                )
                            }
                        }
                    },
                    colors =
                        TopAppBarDefaults
                            .centerAlignedTopAppBarColors(
                                containerColor =
                                    MaterialTheme
                                        .colorScheme
                                        .surface,
                            ),
                )
            },
            bottomBar = {
                NavigationBar(
                    containerColor =
                        MaterialTheme
                            .colorScheme
                            .surface,
                ) {
                    tabs.forEach {
                        tab ->

                        NavigationBarItem(
                            selected =
                                selectedTab ==
                                    tab.id,
                            onClick = {
                                onTabSelected(
                                    tab.id,
                                )
                            },
                            icon = {
                                Text(
                                    text =
                                        tab.shortLabel,
                                    fontWeight =
                                        FontWeight.Bold,
                                )
                            },
                            label = {
                                Text(
                                    text =
                                        tab.label,
                                    maxLines = 1,
                                )
                            },
                            colors =
                                NavigationBarItemDefaults
                                    .colors(
                                        selectedIconColor =
                                            MaterialTheme
                                                .colorScheme
                                                .primary,
                                        selectedTextColor =
                                            MaterialTheme
                                                .colorScheme
                                                .primary,
                                        indicatorColor =
                                            MaterialTheme
                                                .colorScheme
                                                .primaryContainer,
                                        unselectedIconColor =
                                            MaterialTheme
                                                .colorScheme
                                                .onSurfaceVariant,
                                        unselectedTextColor =
                                            MaterialTheme
                                                .colorScheme
                                                .onSurfaceVariant,
                                    ),
                        )
                    }
                }
            },
        ) {
            innerPadding ->

            Column(
                modifier =
                    Modifier
                        .fillMaxSize()
                        .background(
                            MaterialTheme
                                .colorScheme
                                .background,
                        )
                        .padding(
                            innerPadding,
                        ),
            ) {
                Text(
                    text =
                        currentPageTitle,
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .padding(
                                horizontal =
                                    20.dp,
                                vertical =
                                    14.dp,
                            ),
                    style =
                        MaterialTheme
                            .typography
                            .headlineSmall,
                    fontWeight =
                        FontWeight.Bold,
                    textAlign =
                        TextAlign.Center,
                )

                HorizontalDivider(
                    color =
                        MaterialTheme
                            .colorScheme
                            .outlineVariant,
                )

                Box(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .weight(1f),
                ) {
                    content(
                        Modifier.fillMaxSize(),
                    )
                }
            }
        }
    }
}