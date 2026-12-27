package com.learntest.app.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * Obsidian-inspired matte graphite & violet palette for focused knowledge work.
 */
object BrandColors {
    val Emerald = Color(0xFF7C3AED)       // Primary Obsidian violet accent
    val EmeraldDeep = Color(0xFF5B21B6)
    val EmeraldBright = Color(0xFFA78BFA) // Dark-mode luminous violet
    val EmeraldTint = Color(0xFFEDE9FE)
    val Ink = Color(0xFF222222)
    val InkMuted = Color(0xFF5C5C66)
    val Paper = Color(0xFFFAFAFA)
    val PaperPure = Color(0xFFFFFFFF)
    val PaperMuted = Color(0xFFF2F2F5)
    val Hairline = Color(0xFFE4E4E8)
    val HairlineStrong = Color(0xFFCFCFD6)
    val Ruby = Color(0xFFDC2626)
    val RubyTint = Color(0xFFFEE2E2)
    val Amber = Color(0xFFB45309)
    val AmberTint = Color(0xFFFEF3C7)
    val Indigo = Color(0xFF4F46E5)
    val IndigoTint = Color(0xFFEEF2FF)
}

private val LightColors = lightColorScheme(
    primary = BrandColors.Emerald,
    onPrimary = Color.White,
    primaryContainer = BrandColors.EmeraldTint,
    onPrimaryContainer = BrandColors.EmeraldDeep,
    secondary = BrandColors.Ink,
    onSecondary = Color.White,
    secondaryContainer = BrandColors.EmeraldTint,
    onSecondaryContainer = BrandColors.EmeraldDeep,
    tertiary = Color(0xFF059669),
    onTertiary = Color.White,
    background = BrandColors.Paper,
    onBackground = BrandColors.Ink,
    surface = BrandColors.PaperPure,
    onSurface = BrandColors.Ink,
    surfaceVariant = BrandColors.PaperMuted,
    onSurfaceVariant = BrandColors.InkMuted,
    surfaceContainerLowest = BrandColors.PaperPure,
    surfaceContainerLow = Color(0xFFF7F7F9),
    surfaceContainer = BrandColors.Paper,
    surfaceContainerHigh = Color(0xFFF0F0F4),
    surfaceContainerHighest = BrandColors.PaperMuted,
    surfaceTint = Color.Transparent,
    outline = BrandColors.HairlineStrong,
    outlineVariant = BrandColors.Hairline,
    error = BrandColors.Ruby,
    onError = Color.White,
    errorContainer = BrandColors.RubyTint,
    onErrorContainer = Color(0xFF7F1D1D)
)

private val DarkColors = darkColorScheme(
    primary = BrandColors.EmeraldBright,
    onPrimary = Color(0xFF1E1038),
    primaryContainer = Color(0xFF332258),
    onPrimaryContainer = Color(0xFFEDE9FE),
    secondary = Color(0xFFDADADA),
    onSecondary = Color(0xFF1E1E1E),
    secondaryContainer = Color(0xFF2D2542),
    onSecondaryContainer = Color(0xFFEDE9FE),
    tertiary = Color(0xFF34D399),
    onTertiary = Color(0xFF052E16),
    background = Color(0xFF1E1E1E),
    onBackground = Color(0xFFDADADA),
    surface = Color(0xFF262626),
    onSurface = Color(0xFFDADADA),
    surfaceVariant = Color(0xFF2F2F33),
    onSurfaceVariant = Color(0xFFA1A1A8),
    surfaceContainerLowest = Color(0xFF191919),
    surfaceContainerLow = Color(0xFF202020),
    surfaceContainer = Color(0xFF262626),
    surfaceContainerHigh = Color(0xFF2D2D2D),
    surfaceContainerHighest = Color(0xFF343434),
    surfaceTint = Color.Transparent,
    outline = Color(0xFF424247),
    outlineVariant = Color(0xFF333338),
    error = Color(0xFFF87171),
    onError = Color(0xFF450A0A),
    errorContainer = Color(0xFF451414),
    onErrorContainer = Color(0xFFFEE2E2)
)

// Editorial serif for headings/reading titles paired with crisp sans-serif UI text
private val AppTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 44.sp,
        lineHeight = 48.sp,
        letterSpacing = (-1.2).sp,
        fontFeatureSettings = "tnum"
    ),
    headlineSmall = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 24.sp,
        lineHeight = 30.sp,
        letterSpacing = (-0.2).sp
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        letterSpacing = (-0.15).sp
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.5.sp,
        lineHeight = 22.sp
    ),
    titleSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.5.sp,
        lineHeight = 20.sp
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 19.sp
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 13.5.sp,
        lineHeight = 18.sp
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp
    ),
    labelSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 11.sp,
        lineHeight = 14.sp
    )
)

private val AppShapes = Shapes(
    small = RoundedCornerShape(6.dp),
    medium = RoundedCornerShape(10.dp),
    large = RoundedCornerShape(14.dp),
    extraLarge = RoundedCornerShape(20.dp)
)

@Composable
fun LearnAndTestTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkColors else LightColors,
        typography = AppTypography,
        shapes = AppShapes,
        content = content
    )
}
