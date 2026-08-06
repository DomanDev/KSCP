package com.domandev.kscp.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val CareAdvisorLightColorScheme =
    lightColorScheme(
        primary =
            CarePrimary,
        onPrimary =
            CareOnPrimary,
        primaryContainer =
            CarePrimaryContainer,
        onPrimaryContainer =
            CareOnPrimaryContainer,
        inversePrimary =
            CareInversePrimary,

        secondary =
            CareSecondary,
        onSecondary =
            CareOnSecondary,
        secondaryContainer =
            CareSecondaryContainer,
        onSecondaryContainer =
            CareOnSecondaryContainer,

        tertiary =
            CareTertiary,
        onTertiary =
            CareOnTertiary,
        tertiaryContainer =
            CareTertiaryContainer,
        onTertiaryContainer =
            CareOnTertiaryContainer,

        background =
            CareBackground,
        onBackground =
            CareOnBackground,

        surface =
            CareSurface,
        onSurface =
            CareOnSurface,

        surfaceVariant =
            CareSurfaceVariant,
        onSurfaceVariant =
            CareOnSurfaceVariant,

        surfaceDim =
            CareSurfaceDim,
        surfaceBright =
            CareSurfaceBright,

        surfaceContainerLowest =
            CareSurfaceContainerLowest,
        surfaceContainerLow =
            CareSurfaceContainerLow,
        surfaceContainer =
            CareSurfaceContainer,
        surfaceContainerHigh =
            CareSurfaceContainerHigh,
        surfaceContainerHighest =
            CareSurfaceContainerHighest,

        outline =
            CareOutline,
        outlineVariant =
            CareOutlineVariant,

        inverseSurface =
            CareInverseSurface,
        inverseOnSurface =
            CareInverseOnSurface,

        scrim =
            CareScrim,

        error =
            CareError,
        onError =
            CareOnError,
        errorContainer =
            CareErrorContainer,
        onErrorContainer =
            CareOnErrorContainer,
    )

@Composable
fun CareAdvisorTheme(
    content:
        @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme =
            CareAdvisorLightColorScheme,
        typography =
            Typography,
        content =
            content,
    )
}