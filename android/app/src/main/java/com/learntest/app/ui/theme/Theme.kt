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
 * Calm Paper & Emerald palette grounded in Learn&Test's approved Flashcard Stack logo.
 * Light mode matches reading/studying on paper; dark mode uses low-glare slate ink.
 */
object BrandColors {
    val Emerald = Color(0xFF0A7D5C)
    val EmeraldDeep = Color(0xFF065640)
    val EmeraldBright = Color(0xFF4ADEA8)
    val EmeraldTint = Color(0xFFE6F3EE)
    val Ink = Color(0xFF1A2126)
    val InkMuted = Color(0xFF566169)
    val Paper = Color(0xFFF6F4EF)
    val PaperPure = Color(0xFFFFFFFF)
    val PaperMuted = Color(0xFFECE9E1)
    val Hairline = Color(0xFFDFDBD0)
    val HairlineStrong = Color(0xFFC9C4B8)
    val Ruby = Color(0xFFAA2A36)
    val RubyTint = Color(0xFFF9E9EB)
    val Amber = Color(0xFF9A580A)
    val AmberTint = Color(0xFFFAF0E0)
    val Indigo = Color(0xFF3343A3)
    val IndigoTint = Color(0xFFECEFFA)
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
    tertiary = BrandColors.EmeraldDeep,
    onTertiary = Color.White,
    background = BrandColors.Paper,
    onBackground = BrandColors.Ink,
    surface = BrandColors.PaperPure,
    onSurface = BrandColors.Ink,
    surfaceVariant = BrandColors.PaperMuted,
    onSurfaceVariant = BrandColors.InkMuted,
    surfaceContainerLowest = BrandColors.PaperPure,
    surfaceContainerLow = Color(0xFFFAF9F5),
    surfaceContainer = BrandColors.Paper,
    surfaceContainerHigh = Color(0xFFF1EEE7),
    surfaceContainerHighest = BrandColors.PaperMuted,
    surfaceTint = Color.Transparent,
    outline = BrandColors.HairlineStrong,
    outlineVariant = BrandColors.Hairline,
    error = BrandColors.Ruby,
    onError = Color.White,
    errorContainer = BrandColors.RubyTint,
    onErrorContainer = Color(0xFF701820)
)

private val DarkColors = darkColorScheme(
    primary = BrandColors.EmeraldBright,
    onPrimary = Color(0xFF042D20),
    primaryContainer = Color(0xFF0E4736),
    onPrimaryContainer = Color(0xFFB4F4DC),
    secondary = Color(0xFFD5DCE1),
    onSecondary = Color(0xFF141A1E),
    secondaryContainer = Color(0xFF153B30),
    onSecondaryContainer = Color(0xFFB4F4DC),
    tertiary = BrandColors.EmeraldBright,
    onTertiary = Color(0xFF042D20),
    background = Color(0xFF12161A),
    onBackground = Color(0xFFF0EDE6),
    surface = Color(0xFF181E23),
    onSurface = Color(0xFFF0EDE6),
    surfaceVariant = Color(0xFF222A31),
    onSurfaceVariant = Color(0xFF9EA9B2),
    surfaceContainerLowest = Color(0xFF0E1215),
    surfaceContainerLow = Color(0xFF14191D),
    surfaceContainer = Color(0xFF181E23),
    surfaceContainerHigh = Color(0xFF1F272D),
    surfaceContainerHighest = Color(0xFF29323A),
    surfaceTint = Color.Transparent,
    outline = Color(0xFF39444E),
    outlineVariant = Color(0xFF283139),
    error = Color(0xFFF29AA3),
    onError = Color(0xFF5D0F18),
    errorContainer = Color(0xFF47151C),
    onErrorContainer = Color(0xFFFFD8DC)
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
