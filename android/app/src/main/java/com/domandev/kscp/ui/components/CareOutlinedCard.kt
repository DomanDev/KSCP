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

    onClick:
        (() -> Unit)? = null,

    enabled:
        Boolean = true,

    content:
        @Composable
        ColumnScope.() -> Unit,
) {
    val shape =
        RoundedCornerShape(
            20.dp,
        )

    val colors =
        CardDefaults.cardColors(
            containerColor =
                MaterialTheme
                    .colorScheme
                    .surface,
        )

    val elevation =
        CardDefaults.cardElevation(
            defaultElevation =
                0.dp,
        )

    val border =
        BorderStroke(
            width =
                1.dp,

            color =
                MaterialTheme
                    .colorScheme
                    .outlineVariant,
        )

    if (
        onClick ==
        null
    ) {
        Card(
            modifier =
                modifier,

            shape =
                shape,

            colors =
                colors,

            elevation =
                elevation,

            border =
                border,

            content =
                content,
        )
    } else {
        Card(
            onClick =
                onClick,

            modifier =
                modifier,

            enabled =
                enabled,

            shape =
                shape,

            colors =
                colors,

            elevation =
                elevation,

            border =
                border,

            content =
                content,
        )
    }
}