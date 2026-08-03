package com.domandev.kscp.feature.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.domandev.kscp.data.remote.dto.UserDto

@Composable
fun GuardianHomeScreen(
    user: UserDto?,
    onLogout: () -> Unit,
) {
    RoleHomeScreen(
        roleLabel = "보호자",
        user = user,
        onLogout = onLogout,
    )
}

@Composable
fun CaregiverHomeScreen(
    user: UserDto?,
    onLogout: () -> Unit,
) {
    RoleHomeScreen(
        roleLabel = "간병인",
        user = user,
        onLogout = onLogout,
    )
}

@Composable
private fun RoleHomeScreen(
    roleLabel: String,
    user: UserDto?,
    onLogout: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .systemBarsPadding()
            .padding(24.dp),
        verticalArrangement =
            Arrangement.Center,
    ) {
        Text(
            text = "CareAdvisor",
            style =
                MaterialTheme
                    .typography
                    .headlineSmall,
            color =
                MaterialTheme
                    .colorScheme
                    .primary,
            fontWeight = FontWeight.Bold,
        )

        Text(
            text = "$roleLabel 홈",
            modifier =
                Modifier.padding(
                    top = 8.dp,
                ),
            style =
                MaterialTheme
                    .typography
                    .headlineLarge,
            fontWeight = FontWeight.Bold,
        )

        Text(
            text =
                "이름: ${user?.name ?: "-"}",
            modifier =
                Modifier.padding(
                    top = 24.dp,
                ),
        )

        Text(
            text =
                "이메일: ${user?.email ?: "-"}",
            modifier =
                Modifier.padding(
                    top = 8.dp,
                ),
        )

        Button(
            onClick = onLogout,
            modifier = Modifier
                .fillMaxWidth()
                .padding(
                    top = 32.dp,
                ),
        ) {
            Text("로그아웃")
        }
    }
}