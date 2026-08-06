package com.domandev.kscp.feature.home

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AuthRepository
import com.domandev.kscp.feature.profile.ProfileScreen
import com.domandev.kscp.data.repository.CaregiverRepository
import com.domandev.kscp.feature.profile.CaregiverProfileHubScreen
import com.domandev.kscp.data.repository.CaregiverAssignmentRepository
import com.domandev.kscp.feature.assignment.CaregiverAssignmentsScreen
import com.domandev.kscp.feature.schedule.CaregiverScheduleScreen

private data class RoleTab(
    val id: String,
    val label: String,
    val shortLabel: String,
)

private val guardianTabs =
    listOf(
        RoleTab(
            id = "home",
            label = "홈",
            shortLabel = "홈",
        ),
        RoleTab(
            id = "patients",
            label = "환자",
            shortLabel = "환",
        ),
        RoleTab(
            id = "care-plan",
            label = "케어계획",
            shortLabel = "계",
        ),
        RoleTab(
            id = "caregivers",
            label = "간병인",
            shortLabel = "간",
        ),
        RoleTab(
            id = "profile",
            label = "내 정보",
            shortLabel = "나",
        ),
    )

private val caregiverTabs =
    listOf(
        RoleTab(
            id = "home",
            label = "홈",
            shortLabel = "홈",
        ),
        RoleTab(
            id = "requests",
            label = "요청",
            shortLabel = "요",
        ),
        RoleTab(
            id = "schedule",
            label = "일정",
            shortLabel = "일",
        ),
        RoleTab(
            id = "records",
            label = "기록",
            shortLabel = "기",
        ),
        RoleTab(
            id = "profile",
            label = "내 정보",
            shortLabel = "나",
        ),
    )

@Composable
fun GuardianAppShell(
    user: UserDto,
    authRepository: AuthRepository,
    onUserUpdated: (UserDto) -> Unit,
    onLogout: () -> Unit,
) {
    var selectedTab by
        rememberSaveable {
            mutableStateOf("home")
        }

    RoleScaffold(
        tabs = guardianTabs,
        selectedTab = selectedTab,
        onTabSelected = {
            selectedTab = it
        },
    ) { modifier ->
        when (selectedTab) {
            "home" ->
                GuardianHomeScreen(
                    user = user,
                    modifier = modifier,
                )

            "patients" ->
                FeaturePlaceholderScreen(
                    title = "환자 관리",
                    description =
                        "다음 작업에서 환자 목록과 등록 기능을 연결합니다.",
                    modifier = modifier,
                )

            "care-plan" ->
                FeaturePlaceholderScreen(
                    title = "AI 케어 계획",
                    description =
                        "환자 설문과 승인된 케어 계획을 확인하는 화면입니다.",
                    modifier = modifier,
                )

            "caregivers" ->
                FeaturePlaceholderScreen(
                    title = "간병인",
                    description =
                        "간병인 검색과 배정 현황을 확인하는 화면입니다.",
                    modifier = modifier,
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
    onUserUpdated: (UserDto) -> Unit,
    onLogout: () -> Unit,
) {
    var selectedTab by
        rememberSaveable {
            mutableStateOf("home")
        }

    RoleScaffold(
        tabs = caregiverTabs,
        selectedTab = selectedTab,
        onTabSelected = {
            selectedTab = it
        },
    ) { modifier ->
        when (selectedTab) {
            "home" ->
                CaregiverHomeScreen(
                    user = user,
                    modifier = modifier,
                )

            "requests" ->
                CaregiverAssignmentsScreen(
                    assignmentRepository =
                        assignmentRepository,
                    modifier = modifier,
                )

            "schedule" ->
                CaregiverScheduleScreen(
                    assignmentRepository =
                        assignmentRepository,
                    modifier = modifier,
                )

            "records" ->
                FeaturePlaceholderScreen(
                    title = "돌봄 기록",
                    description =
                        "체크리스트와 일일 돌봄 기록을 작성하는 화면입니다.",
                    modifier = modifier,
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

@Composable
private fun RoleScaffold(
    tabs: List<RoleTab>,
    selectedTab: String,
    onTabSelected: (String) -> Unit,
    content:
        @Composable (Modifier) -> Unit,
) {
    Scaffold(
        modifier =
            Modifier.fillMaxSize(),
        bottomBar = {
            NavigationBar {
                tabs.forEach { tab ->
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
                                tab.shortLabel,
                            )
                        },
                        label = {
                            Text(
                                tab.label,
                                maxLines = 1,
                            )
                        },
                    )
                }
            }
        },
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
        ) {
            content(
                Modifier.fillMaxSize(),
            )
        }
    }
}