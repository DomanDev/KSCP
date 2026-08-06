package com.domandev.kscp.feature.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.domandev.kscp.data.remote.dto.UserDto

@Composable
fun GuardianHomeScreen(
    user: UserDto,
    modifier: Modifier = Modifier,
) {
    RoleHomeContent(
        title =
            "${user.name ?: "보호자"}님, 안녕하세요",
        description =
            "환자 등록과 케어 계획을 모바일에서 관리할 수 있습니다.",
        modifier = modifier,
    )
}

@Composable
fun CaregiverHomeScreen(
    user: UserDto,
    modifier: Modifier = Modifier,
) {
    RoleHomeContent(
        title =
            "${user.name ?: "간병인"}님, 안녕하세요",
        description =
            "배정 요청과 오늘의 돌봄 일정을 확인할 수 있습니다.",
        modifier = modifier,
    )
}

@Composable
fun FeaturePlaceholderScreen(
    description: String,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier =
            modifier
                .fillMaxSize()
                .padding(24.dp),
        verticalArrangement =
            Arrangement.Center,
        horizontalAlignment =
            Alignment.CenterHorizontally,
    ) {
        Text(
            text = description,
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
            textAlign =
                TextAlign.Center,
        )
    }
}

@Composable
private fun RoleHomeContent(
    title: String,
    description: String,
    modifier: Modifier,
) {
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement =
            Arrangement.Center,
        horizontalAlignment =
            Alignment.CenterHorizontally,
    ) {
        Text(
            text = title,
            style =
                MaterialTheme
                    .typography
                    .headlineSmall,
            fontWeight =
                FontWeight.Bold,
            textAlign =
                TextAlign.Center,
        )

        Text(
            text = description,
            modifier =
                Modifier.padding(
                    top = 12.dp,
                ),
            color =
                MaterialTheme
                    .colorScheme
                    .onSurfaceVariant,
            textAlign =
                TextAlign.Center,
        )
    }
}