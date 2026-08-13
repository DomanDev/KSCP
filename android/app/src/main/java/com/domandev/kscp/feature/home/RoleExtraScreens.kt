package com.domandev.kscp.feature.home

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun GuardianBillingScreen(
    modifier: Modifier = Modifier,
) {
    RoleSimplePlaceholderScreen(
        title = "청구",
        description = "모바일 청구 기능은 현재 구현 중입니다. 추후 웹과 동일한 청구 내역 조회 기능을 연결할 예정입니다.",
        modifier = modifier,
    )
}

@Composable
fun MessageInboxScreen(
    title: String,
    modifier: Modifier = Modifier,
) {
    RoleSimplePlaceholderScreen(
        title = title,
        description = "모바일 메시지함 기능은 현재 구현 중입니다. 추후 알림/메시지 상세 기능과 함께 연결할 예정입니다.",
        modifier = modifier,
    )
}

@Composable
fun SeniorHealthTestScreen(
    modifier: Modifier = Modifier,
) {
    RoleSimplePlaceholderScreen(
        title = "시니어 건강 테스트",
        description = "모바일 건강 테스트 화면은 추후 연결 예정입니다.",
        modifier = modifier,
    )
}

@Composable
private fun RoleSimplePlaceholderScreen(
    title: String,
    description: String,
    modifier: Modifier = Modifier,
) {
    Column(
        modifier =
            modifier
                .fillMaxSize()
                .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = title,
            style = MaterialTheme.typography.headlineSmall,
            fontWeight = FontWeight.Bold,
        )

        Card(
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = description,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}