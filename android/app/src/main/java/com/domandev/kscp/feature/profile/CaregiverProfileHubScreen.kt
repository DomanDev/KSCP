package com.domandev.kscp.feature.profile

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.domandev.kscp.data.remote.dto.UserDto
import com.domandev.kscp.data.repository.AuthRepository
import com.domandev.kscp.data.repository.CaregiverRepository

@Composable
fun CaregiverProfileHubScreen(
    user: UserDto,
    authRepository: AuthRepository,
    caregiverRepository:
        CaregiverRepository,
    onUserUpdated: (UserDto) -> Unit,
    onLogout: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var selectedSection by
        rememberSaveable {
            mutableStateOf("basic")
        }

    Column(
        modifier =
            modifier.fillMaxSize(),
    ) {
        Row(
            modifier =
                Modifier
                    .horizontalScroll(
                        rememberScrollState(),
                    )
                    .padding(
                        horizontal = 24.dp,
                        vertical = 12.dp,
                    ),
            horizontalArrangement =
                Arrangement.spacedBy(10.dp),
        ) {
            FilterChip(
                selected =
                    selectedSection ==
                        "basic",
                onClick = {
                    selectedSection =
                        "basic"
                },
                label = {
                    Text("기본 정보")
                },
            )

            FilterChip(
                selected =
                    selectedSection ==
                        "caregiver",
                onClick = {
                    selectedSection =
                        "caregiver"
                },
                label = {
                    Text("간병인 정보")
                },
            )

            FilterChip(
                selected =
                    selectedSection ==
                        "availability",
                onClick = {
                    selectedSection =
                        "availability"
                },
                label = {
                    Text("근무 가능시간")
                },
            )
        }

        Box(
            modifier =
                Modifier.weight(1f),
        ) {
            when (selectedSection) {
                "basic" ->
                    ProfileScreen(
                        user = user,
                        roleLabel = "간병인",
                        authRepository =
                            authRepository,
                        onUserUpdated =
                            onUserUpdated,
                        onLogout =
                            onLogout,
                        modifier =
                            Modifier.fillMaxSize(),
                    )

                "caregiver" ->
                    CaregiverDetailProfileScreen(
                        caregiverRepository =
                            caregiverRepository,
                        modifier =
                            Modifier.fillMaxSize(),
                    )

                else ->
                    CaregiverAvailabilityScreen(
                        caregiverRepository =
                            caregiverRepository,
                        modifier =
                            Modifier.fillMaxSize(),
                    )
            }
        }
    }
}