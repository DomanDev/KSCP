package com.domandev.kscp.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun CareOutlinedCard(
    modifier:
        Modifier = Modifier,

    content:
        @Composable
        ColumnScope.() -> Unit,
) {
    Card(
        modifier =
            modifier,

        shape =
            RoundedCornerShape(
                20.dp,
            ),

        colors =
            CardDefaults.cardColors(
                containerColor =
                    MaterialTheme
                        .colorScheme
                        .surface,
            ),

        elevation =
            CardDefaults.cardElevation(
                defaultElevation =
                    0.dp,
            ),

        border =
            BorderStroke(
                width =
                    1.dp,

                color =
                    MaterialTheme
                        .colorScheme
                        .outlineVariant,
            ),

        content =
            content,
    )
}