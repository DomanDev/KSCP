package com.domandev.kscp.feature.home

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.Alignment
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AuthRepository
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.data.repository.CaregiverRepository
import com.domandev.kscp.data.repository.CaregiverCareRecordRepository
import com.domandev.kscp.data.repository.CaregiverPatientRepository
import com.domandev.kscp.data.repository.GuardianPatientRepository
import com.domandev.kscp.data.repository.GuardianSurveyRepository
import com.domandev.kscp.data.repository.GuardianCaregiverRepository
import com.domandev.kscp.data.repository.NotificationRepository
import com.domandev.kscp.feature.assignment.CaregiverAssignmentsScreen
import com.domandev.kscp.feature.assignment.AssignmentFilter
import com.domandev.kscp.feature.profile.CaregiverProfileHubScreen
import com.domandev.kscp.feature.profile.ProfileScreen
import com.domandev.kscp.feature.schedule.CaregiverScheduleScreen
import com.domandev.kscp.feature.careplan.CaregiverCarePlanScreen
import com.domandev.kscp.feature.record.CaregiverRecordHubScreen
import com.domandev.kscp.feature.guardianpatient.GuardianPatientsScreen
import com.domandev.kscp.feature.guardiancaregiver.GuardianCaregiversScreen
import com.domandev.kscp.feature.guardianaiplan.GuardianAiScheduleScreen
import com.domandev.kscp.feature.notification.NotificationScreen
import com.domandev.kscp.feature.notification.NotificationViewModel
import com.domandev.kscp.feature.guardianbilling.GuardianBillingScreen
import com.domandev.kscp.feature.guardianpatient.GuardianPatientDetailScreen
import com.domandev.kscp.feature.patient.CaregiverPatientsScreen
import kotlinx.coroutines.launch

private data class RoleTab(
    val id: String,
    val label: String,
    val pageTitle: String,
    val icon: ImageVector,
)

private val guardianBottomTabs =
    listOf(
        RoleTab(
            id = "home",
            label = "홈",
            pageTitle = "홈",
            icon = RoleMenuIcons.Home,
        ),
        RoleTab(
            id = "patients",
            label = "환자",
            pageTitle = "환자 관리",
            icon = RoleMenuIcons.Patients,
        ),
        RoleTab(
            id = "care-plan",
            label = "AI 스케줄",
            pageTitle = "AI 케어 스케줄",
            icon = RoleMenuIcons.CarePlan,
        ),
        RoleTab(
            id = "caregivers",
            label = "간병인",
            pageTitle = "간병인 배정",
            icon = RoleMenuIcons.CaregiverMatching,
        ),
        RoleTab(
            id = "billing",
            label = "청구",
            pageTitle = "청구",
            icon = RoleMenuIcons.Billing,
        ),
    )

private val guardianDrawerTabs =
    listOf(
        RoleTab(
            id = "home",
            label = "홈",
            pageTitle = "홈",
            icon = RoleMenuIcons.Home,
        ),
        RoleTab(
            id = "patients",
            label = "환자 관리",
            pageTitle = "환자 관리",
            icon = RoleMenuIcons.Patients,
        ),
        RoleTab(
            id = "care-plan",
            label = "AI 케어 스케줄",
            pageTitle = "AI 케어 스케줄",
            icon = RoleMenuIcons.CarePlan,
        ),
        RoleTab(
            id = "caregivers",
            label = "간병인 배정",
            pageTitle = "간병인 배정",
            icon = RoleMenuIcons.CaregiverMatching,
        ),
        RoleTab(
            id = "billing",
            label = "청구",
            pageTitle = "청구",
            icon = RoleMenuIcons.Billing,
        ),
        RoleTab(
            id = "messages",
            label = "메시지함",
            pageTitle = "메시지함",
            icon = RoleMenuIcons.Messages,
        ),
    )

private val caregiverBottomTabs =
    listOf(
        RoleTab(
            id = "home",
            label = "홈",
            pageTitle = "홈",
            icon = RoleMenuIcons.Dashboard,
        ),
        RoleTab(
            id = "patients",
            label = "환자 관리",
            pageTitle = "환자 관리",
            icon = RoleMenuIcons.Patients,
        ),
        RoleTab(
            id = "care-plans",
            label = "케어 계획",
            pageTitle = "케어 계획",
            icon = RoleMenuIcons.CarePlan,
        ),
        RoleTab(
            id = "records",
            label = "돌봄 기록",
            pageTitle = "돌봄 기록",
            icon = RoleMenuIcons.CareRecords,
        ),
        RoleTab(
            id = "schedule",
            label = "일정",
            pageTitle = "내 스케줄",
            icon = RoleMenuIcons.Schedule,
        ),
        

    )

private val caregiverDrawerTabs =
    listOf(
        RoleTab(
            id = "home",
            label = "대시보드",
            pageTitle = "대시보드",
            icon = RoleMenuIcons.Dashboard,
        ),
        RoleTab(
            id = "requests",
            label = "배정 요청",
            pageTitle = "배정 요청",
            icon = RoleMenuIcons.AssignmentRequests,
        ),
        RoleTab(
            id = "patients",
            label = "환자 관리",
            pageTitle = "환자 관리",
            icon = RoleMenuIcons.Patients,
        ),
        RoleTab(
            id = "care-plans",
            label = "케어 계획",
            pageTitle = "케어 계획",
            icon = RoleMenuIcons.CarePlan,
        ),
        RoleTab(
            id = "records",
            label = "돌봄 기록",
            pageTitle = "돌봄 기록",
            icon = RoleMenuIcons.CareRecords,
        ),
        RoleTab(
            id = "schedule",
            label = "내 스케줄",
            pageTitle = "내 스케줄",
            icon = RoleMenuIcons.Schedule,
        ),
        RoleTab(
            id = "messages",
            label = "메시지함",
            pageTitle = "메시지함",
            icon = RoleMenuIcons.Messages,
        ),
    )

private fun resolveGuardianNotificationTab(
    actionUrl:
        String,
): String? {

    val path =
        actionUrl
            .substringBefore(
                "#",
            )
            .substringBefore(
                "?",
            )
            .trim()
            .trimEnd(
                '/',
            )

    return when {
        path ==
            "/guardian" ->
            "home"

        path.startsWith(
            "/guardian/patients",
        ) ->
            "patients"

        path.startsWith(
            "/guardian/ai-schedule",
        ) ->
            "care-plan"

        path.startsWith(
            "/guardian/caregivers",
        ) ||
            path.startsWith(
                "/guardian/caregiver-matching",
            ) ||
            path.startsWith(
                "/guardian/care-history",
            ) ->
            "caregivers"

        path.startsWith(
            "/guardian/billing",
        ) ->
            "billing"

        else ->
            null
    }
}

private fun resolveCaregiverNotificationTab(
    actionUrl:
        String,
): String? {

    val path =
        actionUrl
            .substringBefore(
                "#",
            )
            .substringBefore(
                "?",
            )
            .trim()
            .trimEnd(
                '/',
            )

    return when {
        path ==
            "/caregiver" ->
            "home"

        path.startsWith(
            "/caregiver/requests",
        ) ||
            path.startsWith(
                "/caregiver/assignments",
            ) ->
            "requests"

        path.startsWith(
            "/caregiver/patients",
        ) ->
            "patients"

        path.startsWith(
            "/caregiver/schedule",
        ) ->
            "schedule"

        path.startsWith(
            "/caregiver/care-plan",
        ) ||
            path.startsWith(
                "/caregiver/care-plans",
            ) ->
            "care-plans"

        path.startsWith(
            "/caregiver/records",
        ) ||
            path.startsWith(
                "/caregiver/care-records",
            ) ||
            path.startsWith(
                "/caregiver/checklist",
            ) ||
            path.startsWith(
                "/caregiver/care-history",
            ) ->
            "records"

        path.startsWith(
            "/caregiver/profile",
        ) ->
            "profile"

        else ->
            null
    }
}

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

    var selectedPatientDetailId
        by rememberSaveable {
            mutableStateOf<String?>(
                null,
            )
        }

    var pendingCompletedHistoryAssignmentId
        by rememberSaveable {
            mutableStateOf<String?>(
                null,
            )
        }

    var selectedAiSchedulePatientId
        by rememberSaveable {
            mutableStateOf<String?>(
                null,
            )
        }

    var patientListRefreshKey
        by rememberSaveable {
            mutableStateOf(
                0,
            )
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
        roleLabel = "보호자",
        drawerTabs = guardianDrawerTabs,
        bottomTabs = guardianBottomTabs,
        selectedTab = selectedTab,
        unreadNotificationCount = notificationUiState.unreadCount,
        pageTitleOverride =
            when {
                showNotifications ->
                    "메시지함"

                selectedPatientDetailId !=
                    null ->
                    "환자 상세"

                else ->
                    null
            },
        onTabSelected = {
            selectedTab =
                it
            selectedPatientDetailId =
                null
            selectedAiSchedulePatientId =
                null
            pendingCompletedHistoryAssignmentId =
                null
            showNotifications =
                false
        },
        onNotificationClick = {
            showNotifications = true
            notificationViewModel.refresh()
        },
        drawerAccountLabel = "보호자 계정",
        drawerAccountName = user.name ?: "보호자",
        drawerAccountDescription = "가족 돌봄 관리 계정",
        onEditProfileClick = {
            selectedTab = "profile"
            showNotifications = false
        },
        onLogoutClick = onLogout,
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

                canOpenRelated = {
                    notification ->

                    resolveGuardianNotificationTab(
                        notification.actionUrl,
                    ) !=
                        null
                },

                onOpenRelated = {
                    notification ->

                    resolveGuardianNotificationTab(
                        notification.actionUrl,
                    )
                        ?.let {
                            tabId ->

                            notificationViewModel
                                .closeNotificationDetail()

                            selectedPatientDetailId =
                                null

                            showNotifications =
                                false

                            selectedTab =
                                tabId
                        }
                },

                modifier =
                    modifier,
            )

            return@RoleScaffold
        }

        selectedPatientDetailId
            ?.let {
                patientId ->

                GuardianPatientDetailScreen(
                    patientId =
                        patientId,

                    patientRepository =
                        guardianPatientRepository,

                    surveyRepository =
                        guardianSurveyRepository,

                    caregiverRepository =
                        guardianCaregiverRepository,

                    onAiScheduleClick = {
                        targetPatientId ->

                        selectedAiSchedulePatientId =
                            targetPatientId

                        selectedPatientDetailId =
                            null

                        selectedTab =
                            "care-plan"
                    },

                    onBack = {
                        selectedPatientDetailId =
                            null

                        patientListRefreshKey +=
                            1
                    },

                    onDeleted = {
                        selectedPatientDetailId =
                            null

                        selectedTab =
                            "patients"

                        patientListRefreshKey +=
                            1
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

                        selectedPatientDetailId =
                            null

                        selectedAiSchedulePatientId =
                            null

                        selectedTab =
                            tabId
                    },

                    onPatientDetail = {
                        patientId ->

                        /*
                        * 홈에서 환자 상세로 진입하더라도
                        * 상세 화면은 '환자 관리' 영역에 속하므로
                        * 사이드바/하단 메뉴 선택 상태도 환자로 변경한다.
                        */
                        selectedTab =
                            "patients"

                        selectedPatientDetailId =
                            patientId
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

                    caregiverRepository =
                        guardianCaregiverRepository,

                    onPatientDetail = {
                        patientId ->

                        selectedPatientDetailId =
                            patientId
                    },

                    onCaregiverAction = {
                        pendingCompletedHistoryAssignmentId =
                            null

                        selectedPatientDetailId =
                            null

                        selectedTab =
                            "caregivers"
                    },

                    onCompletedCareHistory = {
                        assignmentId ->

                        pendingCompletedHistoryAssignmentId =
                            assignmentId

                        selectedPatientDetailId =
                            null

                        selectedTab =
                            "caregivers"
                    },

                    refreshKey =
                        patientListRefreshKey,

                    modifier =
                        modifier,
                )

            "care-plan" ->
                GuardianAiScheduleScreen(
                    patientRepository =
                        guardianPatientRepository,

                    surveyRepository =
                        guardianSurveyRepository,

                    initialPatientId =
                        selectedAiSchedulePatientId,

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

                    initialCompletedHistoryAssignmentId =
                        pendingCompletedHistoryAssignmentId,

                    onInitialCompletedHistoryConsumed = {
                        pendingCompletedHistoryAssignmentId =
                            null
                    },

                    modifier =
                        modifier,
                )

            "billing" ->
                GuardianBillingScreen(
                    repository =
                        guardianCaregiverRepository,

                    modifier =
                        modifier,
                )

            "health-test" ->
                SeniorHealthTestScreen(
                    modifier = modifier,
                )

            "messages" ->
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

                    canOpenRelated = {
                        notification ->

                        resolveGuardianNotificationTab(
                            notification.actionUrl,
                        ) !=
                            null
                    },

                    onOpenRelated = {
                        notification ->

                        resolveGuardianNotificationTab(
                            notification.actionUrl,
                        )
                            ?.let {
                                tabId ->

                                notificationViewModel
                                    .closeNotificationDetail()

                                selectedPatientDetailId =
                                    null
                                
                                selectedAiSchedulePatientId =
                                    null

                                showNotifications =
                                    false

                                selectedTab =
                                    tabId
                            }
                    },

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

    var caregiverHomeRefreshKey
        by rememberSaveable {
            mutableStateOf(
                0,
            )
        }

    var selectedCareRecordAssignmentId
        by rememberSaveable {
            mutableStateOf<String?>(
                null,
            )
        }

    var selectedChecklistAssignmentId
        by rememberSaveable {
            mutableStateOf<String?>(
                null,
            )
        }

    var openRequestedAssignmentsOnly
        by rememberSaveable {
            mutableStateOf(
                false,
            )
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
        drawerTabs = caregiverDrawerTabs,
        bottomTabs = caregiverBottomTabs,
        selectedTab = selectedTab,
        unreadNotificationCount = notificationUiState.unreadCount,
        pageTitleOverride =
            if (showNotifications) {
                "메시지함"
            } else {
                null
            },
        onTabSelected = {
            tabId ->

            if (
                tabId ==
                "home"
            ) {
                caregiverHomeRefreshKey +=
                    1
            }

            if (
                tabId ==
                "requests"
            ) {
                /*
                * 사이드바/하단 일반 진입은
                * 전체 필터에서 시작
                */
                openRequestedAssignmentsOnly =
                    false
            }

            if (
                tabId ==
                "records"
            ) {
                selectedCareRecordAssignmentId =
                    null

                selectedChecklistAssignmentId =
                    null
            }

            selectedTab =
                tabId

            showNotifications =
                false
        },
        onNotificationClick = {
            showNotifications = true
            notificationViewModel.refresh()
        },
        drawerAccountLabel = "간병인 계정",
        drawerAccountName = user.name ?: "간병인",
        drawerAccountDescription = "비의료 재가 돌봄 담당자",
        onEditProfileClick = {
            selectedTab = "profile"
            showNotifications = false
        },
        onLogoutClick = onLogout,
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

                canOpenRelated = {
                    notification ->

                    resolveCaregiverNotificationTab(
                        notification.actionUrl,
                    ) !=
                        null
                },

                onOpenRelated = {
                    notification ->

                    resolveCaregiverNotificationTab(
                        notification.actionUrl,
                    )
                        ?.let {
                            tabId ->

                            notificationViewModel
                                .closeNotificationDetail()

                            showNotifications =
                                false

                            selectedTab =
                                tabId
                        }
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

                    refreshKey =
                        caregiverHomeRefreshKey,

                    onNavigate = {
                        tabId ->

                        when (
                            tabId
                        ) {
                            /*
                            * 홈의 '받은 배정 요청'
                            */
                            "requests-requested" -> {
                                openRequestedAssignmentsOnly =
                                    true

                                selectedTab =
                                    "requests"
                            }

                            /*
                            * 홈의 체크리스트 완료율 /
                            * 오늘의 체크리스트
                            */
                            "records-checklist" -> {
                                selectedCareRecordAssignmentId =
                                    null

                                selectedChecklistAssignmentId =
                                    null

                                selectedTab =
                                    "records"
                            }

                            else -> {
                                if (
                                    tabId ==
                                    "requests"
                                ) {
                                    openRequestedAssignmentsOnly =
                                        false
                                }

                                if (
                                    tabId ==
                                    "records"
                                ) {
                                    selectedCareRecordAssignmentId =
                                        null
                                }

                                selectedTab =
                                    tabId
                            }
                        }
                    },

                    onOpenChecklistPatient = {
                        assignmentId ->

                        /*
                        * 홈의 오늘 체크리스트 환자를
                        * 직접 선택해서 들어가는 경로.
                        *
                        * 일일 돌봄 기록 선택값은 제거한다.
                        */
                        selectedCareRecordAssignmentId =
                            null

                        selectedChecklistAssignmentId =
                            assignmentId

                        selectedTab =
                            "records"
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

                    initialFilter =
                        if (
                            openRequestedAssignmentsOnly
                        ) {
                            AssignmentFilter
                                .REQUESTED
                        } else {
                            AssignmentFilter
                                .ALL
                        },

                    modifier =
                        modifier,
                )

            "patients" ->
                CaregiverPatientsScreen(
                    patientRepository =
                        patientRepository,

                    assignmentRepository =
                        assignmentRepository,

                    onOpenRecords = {
                        assignmentId ->

                        selectedChecklistAssignmentId =
                            null

                        selectedCareRecordAssignmentId =
                            assignmentId

                        selectedTab =
                            "records"
                    },

                    modifier =
                        modifier,
                )

            "care-plans" ->
                CaregiverCarePlanScreen(
                    assignmentRepository =
                        assignmentRepository,

                    patientRepository =
                        patientRepository,

                    modifier =
                        modifier,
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

                    preselectedAssignmentId =
                        selectedCareRecordAssignmentId,

                    preselectedChecklistAssignmentId =
                        selectedChecklistAssignmentId,

                    modifier =
                        modifier,
                )

            "messages" ->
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

                    canOpenRelated = {
                        notification ->

                        resolveCaregiverNotificationTab(
                            notification.actionUrl,
                        ) !=
                            null
                    },

                    onOpenRelated = {
                        notification ->

                        resolveCaregiverNotificationTab(
                            notification.actionUrl,
                        )
                            ?.let {
                                tabId ->

                                notificationViewModel
                                    .closeNotificationDetail()

                                showNotifications =
                                    false

                                selectedTab =
                                    tabId
                            }
                    },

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
    roleLabel: String,
    drawerTabs: List<RoleTab>,
    bottomTabs: List<RoleTab>,
    selectedTab: String,
    unreadNotificationCount: Int,
    pageTitleOverride: String? = null,
    onTabSelected: (String) -> Unit,
    onNotificationClick: () -> Unit,
    drawerAccountLabel: String,
    drawerAccountName: String,
    drawerAccountDescription: String,
    onEditProfileClick: () -> Unit,
    onLogoutClick: () -> Unit,
    content: @Composable (Modifier) -> Unit,
) {
    val drawerState =
        rememberDrawerState(
            initialValue =
                DrawerValue.Closed,
        )

    val coroutineScope =
        rememberCoroutineScope()

    val allTabs =
        (drawerTabs + bottomTabs)
            .distinctBy { it.id }

    val currentTab =
        allTabs.firstOrNull {
            it.id == selectedTab
        } ?: bottomTabs.first()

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

                drawerTabs.forEach {
                    tab ->

                    NavigationDrawerItem(
                        label = {
                            Text(
                                text =
                                    tab.label,
                            )
                        },

                        icon = {
                            Icon(
                                imageVector =
                                    tab.icon,

                                contentDescription =
                                    tab.label,

                                modifier =
                                    Modifier.size(
                                        20.dp,
                                    ),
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
                                horizontal =
                                    12.dp,
                            ),
                    )
                }

                Spacer(
                    modifier =
                        Modifier.weight(
                            1f,
                        ),
                )

                HorizontalDivider(
                    modifier =
                        Modifier.padding(
                            top = 12.dp,
                        ),
                    color =
                        MaterialTheme
                            .colorScheme
                            .outlineVariant,
                )

                Card(
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .padding(
                                horizontal = 16.dp,
                                vertical = 16.dp,
                            ),
                    shape =
                        RoundedCornerShape(
                            22.dp,
                        ),
                    colors =
                        CardDefaults.cardColors(
                            containerColor =
                                Color.White,
                        ),
                    border =
                        BorderStroke(
                            width = 1.dp,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .outlineVariant
                                    .copy(alpha = 0.55f),
                        ),
                ) {
                    Column(
                        modifier =
                            Modifier.padding(
                                18.dp,
                            ),
                    ) {
                        Text(
                            text =
                                drawerAccountLabel,
                            style =
                                MaterialTheme
                                    .typography
                                    .bodySmall,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .primary,
                            fontWeight =
                                FontWeight.SemiBold,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(
                                    8.dp,
                                ),
                        )

                        Text(
                            text =
                                drawerAccountName,
                            style =
                                MaterialTheme
                                    .typography
                                    .titleLarge,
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
                                drawerAccountDescription,
                            style =
                                MaterialTheme
                                    .typography
                                    .bodyMedium,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .onSurfaceVariant,
                        )

                        Spacer(
                            modifier =
                                Modifier.height(
                                    18.dp,
                                ),
                        )

                        OutlinedButton(
                            onClick = {
                                onEditProfileClick()

                                coroutineScope.launch {
                                    drawerState.close()
                                }
                            },
                            modifier =
                                Modifier.fillMaxWidth(),
                            shape =
                                RoundedCornerShape(
                                    18.dp,
                                ),
                            colors =
                                ButtonDefaults.outlinedButtonColors(
                                    containerColor =
                                        Color.White,
                                ),
                            border =
                                BorderStroke(
                                    width = 1.dp,
                                    color =
                                        MaterialTheme
                                            .colorScheme
                                            .outlineVariant
                                            .copy(alpha = 0.65f),
                                ),
                        ) {
                            Icon(
                                imageVector =
                                    RoleMenuIcons.Profile,
                                contentDescription =
                                    null,
                                modifier =
                                    Modifier.size(
                                        18.dp,
                                    ),
                            )

                            Spacer(
                                modifier =
                                    Modifier.size(
                                        8.dp,
                                    ),
                            )

                            Text(
                                "프로필 수정",
                            )
                        }
                    }
                }

                OutlinedButton(
                    onClick =
                        onLogoutClick,
                    modifier =
                        Modifier
                            .fillMaxWidth()
                            .padding(
                                horizontal = 16.dp,
                            ),
                    shape =
                        RoundedCornerShape(
                            18.dp,
                        ),
                    colors =
                        ButtonDefaults.outlinedButtonColors(
                            containerColor =
                                Color.White,
                        ),
                    border =
                        BorderStroke(
                            width = 1.dp,
                            color =
                                MaterialTheme
                                    .colorScheme
                                    .outlineVariant
                                    .copy(alpha = 0.65f),
                        ),
                ) {
                    Icon(
                        imageVector =
                            RoleMenuIcons.Logout,
                        contentDescription =
                            null,
                        modifier =
                            Modifier.size(
                                18.dp,
                            ),
                    )

                    Spacer(
                        modifier =
                            Modifier.size(
                                8.dp,
                            ),
                    )

                    Text(
                        "로그아웃",
                    )
                }

                Spacer(
                    modifier =
                        Modifier.height(
                            12.dp,
                        ),
                )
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

                            modifier =
                                Modifier.padding(
                                    end = 6.dp,
                                ),
                        ) {
                            Box(
                                modifier =
                                    Modifier.size(
                                        40.dp,
                                    ),
                            ) {
                                Icon(
                                    imageVector =
                                        RoleMenuIcons.Notifications,

                                    contentDescription =
                                        "메시지함",

                                    modifier =
                                        Modifier
                                            .size(
                                                24.dp,
                                            )
                                            .align(
                                                Alignment.Center,
                                            ),
                                )

                                if (
                                    unreadNotificationCount >
                                    0
                                ) {
                                    Badge(
                                        modifier =
                                            Modifier
                                                .align(
                                                    Alignment.TopEnd,
                                                )
                                                .offset(
                                                    x = (-6).dp,
                                                    y = 2.dp,
                                                ),
                                    ) {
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
                    bottomTabs.forEach { tab ->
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
                                Icon(
                                    imageVector =
                                        tab.icon,

                                    contentDescription =
                                        tab.label,

                                    modifier =
                                        Modifier.size(
                                            22.dp,
                                        ),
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