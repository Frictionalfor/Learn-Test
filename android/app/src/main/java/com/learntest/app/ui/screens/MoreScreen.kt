package com.learntest.app.ui.screens

import android.net.Uri
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.border
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChevronRight
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.QrCodeScanner
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Sync
import com.learntest.app.data.SyncProtocol
import com.learntest.app.ui.components.QrScannerDialog
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.learntest.app.data.PairedDevice
import com.learntest.app.data.PendingSyncRequest
import com.learntest.app.data.SyncMode
import com.learntest.app.data.SyncPairingSession
import com.learntest.app.domain.AIConfig
import com.learntest.app.domain.AnalyticsSummary
import com.learntest.app.domain.GlobalSearchHit
import com.learntest.app.domain.QuizAttempt
import com.learntest.app.ui.components.LedgerRow
import com.learntest.app.ui.components.SectionTitle

@Composable
fun MoreScreen(
    workspaceName: String,
    analytics: AnalyticsSummary,
    attempts: List<QuizAttempt>,
    aiConfig: AIConfig,
    globalQuery: String,
    globalResults: List<GlobalSearchHit>,
    pomodoroModeLabel: String,
    pomodoroDurationSec: Int,
    pomodoroRemainingSec: Int,
    isPomodoroRunning: Boolean,
    onGlobalSearchChange: (String) -> Unit,
    onPomodoroPreset: (String, Int) -> Unit,
    onTogglePomodoro: () -> Unit,
    onResetPomodoro: () -> Unit,
    onOpenApiKeys: () -> Unit,
    onExportUri: (Uri) -> Unit,
    syncMode: SyncMode,
    pairedDevices: List<PairedDevice>,
    pendingSyncRequests: List<PendingSyncRequest>,
    activePairing: SyncPairingSession?,
    isSyncWorking: Boolean,
    onSetSyncMode: (SyncMode) -> Unit,
    onStartPairing: () -> Unit,
    onPairWithPeer: (String, String, () -> Unit) -> Unit,
    onSyncNow: (String) -> Unit,
    onApprovePending: (String) -> Unit,
    onRejectPending: (String) -> Unit,
    onRemovePeer: (String) -> Unit
) {
    val context = LocalContext.current
    var pairUriInput by remember { mutableStateOf("") }
    var otpInput by remember { mutableStateOf("") }
    var showQrScanner by remember { mutableStateOf(false) }
    var showManualUri by remember { mutableStateOf(false) }
    var scannedPeerLabel by remember { mutableStateOf<String?>(null) }
    val exportLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) onExportUri(uri)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 32.dp)
    ) {
        // Heading + Search
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 18.dp)
            ) {
                Text("Tools", style = MaterialTheme.typography.headlineSmall)
                Spacer(Modifier.height(14.dp))
                AccessibleInputField(
                    value = globalQuery,
                    onValueChange = onGlobalSearchChange,
                    placeholder = "Search sources, notes, cards, quizzes…",
                    a11yLabel = "Search sources, notes, flashcards, and quizzes",
                    leadingIcon = {
                        Icon(
                            Icons.Outlined.Search,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                )
                if (globalQuery.isNotBlank()) {
                    Spacer(Modifier.height(10.dp))
                    if (globalResults.isEmpty()) {
                        Text("No matches found.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    } else {
                        globalResults.take(8).forEach { hit ->
                            Column(modifier = Modifier.padding(vertical = 8.dp)) {
                                Text(
                                    "${hit.type.label} · ${hit.title}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.primary,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(hit.snippet, style = MaterialTheme.typography.bodySmall, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            }
                            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                        }
                    }
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }

        // Typographic Focus Timer (no decorative circular ring)
        item {
            val mins = pomodoroRemainingSec / 60
            val secs = pomodoroRemainingSec % 60
            val formatted = String.format("%02d:%02d", mins, secs)
            val progress = if (pomodoroDurationSec > 0) pomodoroRemainingSec.toFloat() / pomodoroDurationSec.toFloat() else 0f

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 20.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    SectionTitle("Focus timer")
                    Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
                        listOf("Focus" to 25, "Break" to 5, "Long" to 15).forEach { (label, min) ->
                            val selected = pomodoroModeLabel == label
                            TextButton(onClick = { onPomodoroPreset(label, min) }) {
                                Text(
                                    text = "${min}m",
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
                                    color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    text = formatted,
                    style = MaterialTheme.typography.displaySmall,
                    color = MaterialTheme.colorScheme.onBackground
                )
                Spacer(Modifier.height(10.dp))
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(3.dp)
                        .clip(RoundedCornerShape(2.dp)),
                    color = MaterialTheme.colorScheme.primary,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant
                )
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = onTogglePomodoro,
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.height(48.dp)
                    ) {
                        Text(if (isPomodoroRunning) "Pause" else "Start")
                    }
                    OutlinedButton(
                        onClick = onResetPomodoro,
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.height(48.dp)
                    ) {
                        Text("Reset")
                    }
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }

        // Ruled Study Ledger (replaces 2x2 Bento hero-metric template)
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 18.dp)
            ) {
                SectionTitle("Progress")
                Spacer(Modifier.height(6.dp))
                LedgerRow("Sources indexed", "${analytics.sourceCount} (${analytics.chunkCount} sections)")
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                LedgerRow("Flashcards due", "${analytics.cardsDueCount} of ${analytics.flashcardCount}")
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                LedgerRow("Reviews completed", "${analytics.totalReviews}")
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                LedgerRow("Average quiz score", "${analytics.averageQuizPercent}% (${analytics.quizAttemptCount} taken)")
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                LedgerRow("Focus time logged", "${analytics.focusMinutes} min")
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }

        if (attempts.isNotEmpty()) {
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp, vertical = 18.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SectionTitle("Recent quiz scores")
                    Spacer(Modifier.height(2.dp))
                    attempts.take(6).reversed().forEachIndexed { idx, a ->
                        val pct = if (a.total > 0) (a.score * 100) / a.total else 0
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                            Text("#${idx + 1}", style = MaterialTheme.typography.labelMedium, modifier = Modifier.width(28.dp))
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .height(6.dp)
                                    .clip(RoundedCornerShape(3.dp))
                                    .background(MaterialTheme.colorScheme.surfaceVariant)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth((pct / 100f).coerceIn(0.02f, 1f))
                                        .height(6.dp)
                                        .clip(RoundedCornerShape(3.dp))
                                        .background(MaterialTheme.colorScheme.primary)
                                )
                            }
                            Spacer(Modifier.width(10.dp))
                            Text(
                                "$pct%",
                                style = MaterialTheme.typography.labelMedium.copy(fontFeatureSettings = "tnum"),
                                modifier = Modifier.width(34.dp)
                            )
                        }
                    }
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }
        }

        // Settings & Backup Rows
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable(onClick = onOpenApiKeys)
                    .padding(horizontal = 20.dp, vertical = 16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("API keys", style = MaterialTheme.typography.titleSmall)
                    Text(
                        if (aiConfig.hasActiveKey) {
                            "${aiConfig.providerType.label} active · ${aiConfig.configuredProviders.size} saved"
                        } else {
                            "No API key configured"
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            HorizontalDivider(modifier = Modifier.padding(horizontal = 20.dp), color = MaterialTheme.colorScheme.outlineVariant)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                        val safe = workspaceName.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-').ifEmpty { "workspace" }
                        exportLauncher.launch("learntest-$safe-backup.json")
                    }
                    .padding(horizontal = 20.dp, vertical = 16.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("Export workspace backup", style = MaterialTheme.typography.titleSmall)
                    Text(
                        "Saves notes, sources, cards, and quizzes as JSON without API keys",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }

        // Device Sync Section (QR + 6-digit OTP + 2 modes)
        item {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 20.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    SectionTitle("Device sync")
                    if (isSyncWorking) {
                        val spinTransition = rememberInfiniteTransition(label = "sync_spin")
                        val spinAngle by spinTransition.animateFloat(
                            initialValue = 0f,
                            targetValue = 360f,
                            animationSpec = infiniteRepeatable(
                                animation = tween(durationMillis = 900, easing = LinearEasing),
                                repeatMode = RepeatMode.Restart
                            ),
                            label = "sync_angle"
                        )
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Sync,
                                contentDescription = "Syncing",
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier
                                    .size(16.dp)
                                    .rotate(spinAngle)
                            )
                            Text(
                                "Syncing…",
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.primary
                            )
                        }
                    }
                }
                if (isSyncWorking) {
                    LinearProgressIndicator(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(3.dp)
                            .clip(RoundedCornerShape(2.dp)),
                        color = MaterialTheme.colorScheme.primary,
                        trackColor = MaterialTheme.colorScheme.surfaceVariant
                    )
                }
                Text(
                    "Sync notes and study progress between phone and laptop over your local network with QR pairing, a shared 6-digit OTP, and AES-256-GCM encryption.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                // 2 Sync mode options
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    SyncMode.entries.forEach { mode ->
                        val selected = syncMode == mode
                        if (selected) {
                            Button(
                                onClick = { onSetSyncMode(mode) },
                                enabled = !isSyncWorking,
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(mode.label, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        } else {
                            OutlinedButton(
                                onClick = { onSetSyncMode(mode) },
                                enabled = !isSyncWorking,
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.weight(1f)
                            ) {
                                Text(mode.label, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                    }
                }

                // Pending approval requests (Ask mode)
                if (pendingSyncRequests.isNotEmpty()) {
                    pendingSyncRequests.forEach { req ->
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(8.dp))
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                "${req.peerName} wants to sync",
                                style = MaterialTheme.typography.titleSmall
                            )
                            Text(
                                "${req.noteCount} notes · ${req.flashcardCount} cards · ${req.sessionCount} sessions · ${req.quizAttemptCount} quizzes",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                Button(
                                    onClick = { onApprovePending(req.id) },
                                    shape = RoundedCornerShape(8.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("Approve")
                                }
                                OutlinedButton(
                                    onClick = { onRejectPending(req.id) },
                                    shape = RoundedCornerShape(8.dp),
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Text("Decline")
                                }
                            }
                        }
                    }
                }

                // Host QR & OTP pairing
                OutlinedButton(
                    onClick = onStartPairing,
                    enabled = !isSyncWorking,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(if (activePairing == null) "Generate QR & OTP" else "Regenerate QR & OTP")
                }

                if (activePairing != null) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 4.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        activePairing.qrBitmap?.let { bmp ->
                            Image(
                                bitmap = bmp.asImageBitmap(),
                                contentDescription = "Device Sync QR Code",
                                modifier = Modifier.size(190.dp)
                            )
                        }
                        Text(
                            "Shared OTP: ${activePairing.otp}",
                            style = MaterialTheme.typography.titleLarge.copy(fontFamily = FontFamily.Monospace)
                        )
                        Text(
                            "${activePairing.host}:${activePairing.port}",
                            style = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace),
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        TextButton(
                            onClick = {
                                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                cm.setPrimaryClip(ClipData.newPlainText("Learn&Test pairing URI", activePairing.pairingUri))
                            }
                        ) {
                            Text("Copy pairing URI")
                        }
                    }
                }

                // Connect to another device (QR scan primary)
                Button(
                    onClick = { showQrScanner = true },
                    enabled = !isSyncWorking,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.QrCodeScanner,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(if (pairUriInput.isBlank()) "Scan QR code" else "Scan another QR code")
                }

                if (scannedPeerLabel != null) {
                    Text(
                        "Scanned: $scannedPeerLabel",
                        style = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace),
                        color = MaterialTheme.colorScheme.primary
                    )
                }

                TextButton(
                    onClick = { showManualUri = !showManualUri },
                    modifier = Modifier.align(Alignment.Start)
                ) {
                    Text(if (showManualUri) "Hide manual URI entry" else "Enter pairing URI manually")
                }

                if (showManualUri) {
                    Text(
                        "Pairing URI",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    AccessibleInputField(
                        value = pairUriInput,
                        onValueChange = {
                            pairUriInput = it
                            scannedPeerLabel = try {
                                val parsed = SyncProtocol.parsePairingUri(it)
                                "${parsed.deviceName} (${parsed.host}:${parsed.port})"
                            } catch (_: Exception) {
                                null
                            }
                        },
                        placeholder = "learntest-sync://pair?...",
                        a11yLabel = "Pairing URI"
                    )
                }
                Text(
                    "6-digit OTP",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                AccessibleInputField(
                    value = otpInput,
                    onValueChange = { otpInput = it.filter(Char::isDigit).take(6) },
                    placeholder = "123456",
                    a11yLabel = "6-digit pairing OTP"
                )
                Button(
                    onClick = {
                        onPairWithPeer(pairUriInput.trim(), otpInput.trim()) {
                            pairUriInput = ""
                            otpInput = ""
                            scannedPeerLabel = null
                        }
                    },
                    enabled = !isSyncWorking && pairUriInput.isNotBlank() && otpInput.length == 6,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text("Pair & sync")
                }

                // Paired devices list
                if (pairedDevices.isNotEmpty()) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    Text(
                        "Paired devices (${pairedDevices.size})",
                        style = MaterialTheme.typography.labelLarge
                    )
                    pairedDevices.forEach { peer ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(peer.name, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(
                                    "${peer.host}:${peer.port}",
                                    style = MaterialTheme.typography.bodySmall.copy(fontFamily = FontFamily.Monospace),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            TextButton(onClick = { onSyncNow(peer.id) }, enabled = !isSyncWorking) {
                                Text("Sync")
                            }
                            IconButton(onClick = { onRemovePeer(peer.id) }) {
                                Icon(Icons.Outlined.DeleteOutline, contentDescription = "Unpair ${peer.name}")
                            }
                        }
                    }
                }
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
        }
    }

    if (showQrScanner) {
        QrScannerDialog(
            onQrScanned = { rawUri ->
                pairUriInput = rawUri
                scannedPeerLabel = try {
                    val parsed = SyncProtocol.parsePairingUri(rawUri)
                    "${parsed.deviceName} (${parsed.host}:${parsed.port})"
                } catch (_: Exception) {
                    "Pairing QR captured"
                }
                showQrScanner = false
            },
            onDismiss = { showQrScanner = false }
        )
    }
}

@Composable
private fun AccessibleInputField(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    a11yLabel: String,
    leadingIcon: (@Composable () -> Unit)? = null
) {
    val shape = RoundedCornerShape(8.dp)
    BasicTextField(
        value = value,
        onValueChange = onValueChange,
        singleLine = true,
        textStyle = MaterialTheme.typography.bodyMedium.copy(color = MaterialTheme.colorScheme.onSurface),
        cursorBrush = SolidColor(MaterialTheme.colorScheme.primary),
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 52.dp)
            .heightIn(min = 52.dp)
            .semantics(mergeDescendants = true) { contentDescription = a11yLabel },
        decorationBox = { innerTextField ->
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 52.dp)
                    .background(MaterialTheme.colorScheme.surface, shape)
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, shape)
                    .padding(horizontal = 14.dp, vertical = 14.dp)
            ) {
                if (leadingIcon != null) {
                    leadingIcon()
                    Spacer(Modifier.width(10.dp))
                }
                Box(modifier = Modifier.weight(1f)) {
                    if (value.isEmpty()) {
                        Text(
                            text = placeholder,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    innerTextField()
                }
            }
        }
    )
}
