package com.domandev.kscp.ui.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonColors
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

@Composable
fun CareDialogActions(
    primaryLabel:
        String,

    onPrimaryClick:
        () -> Unit,

    secondaryLabel:
        String = "취소",

    onSecondaryClick:
        () -> Unit,

    primaryEnabled:
        Boolean = true,

    secondaryEnabled:
        Boolean = true,

    isPrimaryLoading:
        Boolean = false,

    primaryColors:
        ButtonColors =
        ButtonDefaults.buttonColors(),
) {
    Row(
        horizontalArrangement =
            Arrangement.spacedBy(
                8.dp,
            ),
    ) {
        Button(
            onClick =
                onPrimaryClick,

            enabled =
                primaryEnabled,

            colors =
                primaryColors,
        ) {
            if (
                isPrimaryLoading
            ) {
                CircularProgressIndicator(
                    modifier =
                        Modifier.size(
                            18.dp,
                        ),

                    strokeWidth =
                        2.dp,
                )
            } else {
                Text(
                    primaryLabel,
                )
            }
        }

        TextButton(
            onClick =
                onSecondaryClick,

            enabled =
                secondaryEnabled,
        ) {
            Text(
                secondaryLabel,
            )
        }
    }
}