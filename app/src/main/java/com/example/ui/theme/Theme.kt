package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

@Immutable
data class ReflixExtendedColors(
    val isDark: Boolean,
    val background: Color,
    val surface: Color,
    val surfaceElevated: Color,
    val glassSurface: Color,
    val glassBorder: Color,
    val glassHighlight: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val textMuted: Color,
    val brandCrimson: Color,
    val goldAccent: Color,
    val emeraldVip: Color,
    val skyInfo: Color
)

val LocalReflixColors = staticCompositionLocalOf {
    ReflixExtendedColors(
        isDark = true,
        background = DarkBg,
        surface = DarkSurface,
        surfaceElevated = DarkSurfaceElevated,
        glassSurface = DarkGlassSurface,
        glassBorder = DarkGlassBorder,
        glassHighlight = Color(0x18FFFFFF),
        textPrimary = DarkTextPrimary,
        textSecondary = DarkTextSecondary,
        textMuted = DarkTextMuted,
        brandCrimson = ReflixRed,
        goldAccent = GoldAccent,
        emeraldVip = EmeraldVip,
        skyInfo = SkyInfo
    )
}

private val DarkColorScheme = darkColorScheme(
    primary = ReflixRed,
    onPrimary = Color.White,
    primaryContainer = ReflixRedDark,
    onPrimaryContainer = Color.White,
    secondary = GoldAccent,
    onSecondary = Color.Black,
    secondaryContainer = Color(0xFF27221B),
    onSecondaryContainer = GoldShimmer,
    tertiary = SkyInfo,
    background = DarkBg,
    onBackground = DarkTextPrimary,
    surface = DarkSurface,
    onSurface = DarkTextPrimary,
    surfaceVariant = DarkSurfaceElevated,
    onSurfaceVariant = DarkTextSecondary,
    outline = DarkGlassBorder,
    error = Color(0xFFF87171)
)

private val LightColorScheme = lightColorScheme(
    primary = ReflixRed,
    onPrimary = Color.White,
    primaryContainer = Color(0xFFFEE2E2),
    onPrimaryContainer = Color(0xFF7F1D1D),
    secondary = GoldAccent,
    onSecondary = Color.White,
    secondaryContainer = Color(0xFFFEF3C7),
    onSecondaryContainer = Color(0xFF78350F),
    tertiary = Color(0xFF0284C7),
    background = LightBg,
    onBackground = LightTextPrimary,
    surface = LightSurface,
    onSurface = LightTextPrimary,
    surfaceVariant = LightSurfaceElevated,
    onSurfaceVariant = LightTextSecondary,
    outline = LightGlassBorder,
    error = Color(0xFFDC2626)
)

@Composable
fun ReflixTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    val extendedColors = if (darkTheme) {
        ReflixExtendedColors(
            isDark = true,
            background = DarkBg,
            surface = DarkSurface,
            surfaceElevated = DarkSurfaceElevated,
            glassSurface = DarkGlassSurface,
            glassBorder = DarkGlassBorder,
            glassHighlight = Color(0x18FFFFFF),
            textPrimary = DarkTextPrimary,
            textSecondary = DarkTextSecondary,
            textMuted = DarkTextMuted,
            brandCrimson = ReflixRed,
            goldAccent = GoldAccent,
            emeraldVip = EmeraldVip,
            skyInfo = SkyInfo
        )
    } else {
        ReflixExtendedColors(
            isDark = false,
            background = LightBg,
            surface = LightSurface,
            surfaceElevated = LightSurfaceElevated,
            glassSurface = LightGlassSurface,
            glassBorder = LightGlassBorder,
            glassHighlight = Color(0x80FFFFFF),
            textPrimary = LightTextPrimary,
            textSecondary = LightTextSecondary,
            textMuted = LightTextMuted,
            brandCrimson = ReflixRed,
            goldAccent = GoldAccent,
            emeraldVip = EmeraldVip,
            skyInfo = Color(0xFF0284C7)
        )
    }

    CompositionLocalProvider(LocalReflixColors provides extendedColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = ReflixTypography,
            shapes = ReflixShapes,
            content = content
        )
    }
}
