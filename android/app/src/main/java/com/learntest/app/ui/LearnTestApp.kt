package com.learntest.app.ui

import android.content.Intent
import android.net.Uri
import androidx.compose.material3.AlertDialog
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.EditNote
import androidx.compose.material.icons.outlined.ExpandMore
import androidx.compose.material.icons.outlined.Key
import androidx.compose.material.icons.outlined.School
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.learntest.app.R
import com.learntest.app.domain.AIConfig
import com.learntest.app.domain.AIProviderType
import com.learntest.app.ui.components.SectionTitle
import com.learntest.app.ui.components.TextTabStrip
import com.learntest.app.ui.screens.ChatScreen
import com.learntest.app.ui.screens.FlashcardsScreen
import com.learntest.app.ui.screens.MoreScreen
import com.learntest.app.ui.screens.NotesScreen
import com.learntest.app.ui.screens.SourcesScreen
import com.learntest.app.ui.screens.SynthesisScreen
import com.learntest.app.ui.screens.TestsScreen
import com.learntest.app.ui.screens.TroubleshootingScreen
import com.learntest.app.ui.theme.BrandColors

private enum class AppTab(val label: String, val icon: ImageVector) {
    SOURCES("Sources", Icons.Outlined.Description),
    NOTES("Notes", Icons.Outlined.EditNote),
    STUDY("Study", Icons.Outlined.School),
    CHAT("Chat", Icons.Outlined.ChatBubbleOutline),
    TOOLS("Tools", Icons.Outlined.Tune)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LearnTestApp(vm: MainViewModel = viewModel()) {
    val state by vm.uiState.collectAsState()
    var activeTab by remember { mutableStateOf(AppTab.SOURCES) }
    var studySubTab by remember { mutableIntStateOf(0) }
    var chatSubTab by remember { mutableIntStateOf(0) }
    var showWorkspacesSheet by remember { mutableStateOf(false) }
    var showApiKeysSheet by remember { mutableStateOf(false) }
    val context = LocalContext.current

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            Surface(
                color = MaterialTheme.colorScheme.background,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.statusBarsPadding()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 20.dp, end = 12.dp, top = 10.dp, bottom = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier
                                .weight(1f)
                                .clickable { showWorkspacesSheet = true }
                        ) {
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceContainerHigh,
                                shape = RoundedCornerShape(9.dp),
                                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
                                modifier = Modifier.size(32.dp)
                            ) {
                                Image(
                                    painter = painterResource(id = R.drawable.ic_launcher_foreground),
                                    contentDescription = "Learn and Test logo",
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .scale(1.55f)
                                )
                            }
                            Spacer(Modifier.width(10.dp))
                            Text(
                                text = state.activeWorkspace?.name ?: "Learn & Test",
                                style = MaterialTheme.typography.titleMedium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Icon(
                                Icons.Outlined.ExpandMore,
                                contentDescription = "Switch workspace",
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(18.dp)
                            )
                        }

                        IconButton(onClick = { showApiKeysSheet = true }) {
                            Icon(
                                Icons.Outlined.Key,
                                contentDescription = "API keys",
                                tint = if (state.aiConfig.hasActiveKey) {
                                    MaterialTheme.colorScheme.primary
                                } else {
                                    MaterialTheme.colorScheme.onSurfaceVariant
                                },
                                modifier = Modifier.size(20.dp)
                            )
                        }
                    }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                }
            }
        },
        bottomBar = {
            Column(modifier = Modifier.navigationBarsPadding()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                NavigationBar(
                    containerColor = MaterialTheme.colorScheme.surface,
                    tonalElevation = 0.dp
                ) {
                    AppTab.entries.forEach { tab ->
                        NavigationBarItem(
                            selected = activeTab == tab,
                            onClick = { activeTab = tab },
                            icon = { Icon(tab.icon, contentDescription = tab.label, modifier = Modifier.size(21.dp)) },
                            label = { Text(tab.label, maxLines = 1, style = MaterialTheme.typography.labelSmall) }
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            state.errorBanner?.let { msg ->
                BannerBar(text = msg, isError = true, onDismiss = vm::dismissBanners)
            }
            state.statusBanner?.let { msg ->
                BannerBar(text = msg, isError = false, onDismiss = vm::dismissBanners)
            }
            Box(modifier = Modifier.weight(1f)) {
                when (activeTab) {
                    AppTab.SOURCES -> SourcesScreen(
                        sources = state.sources,
                        analytics = state.analytics,
                        searchQuery = state.searchQuery,
                        searchResults = state.searchResults,
                        onSearchChange = vm::updateSearchQuery,
                        onImportUri = vm::importDocument,
                        onAddTextSource = vm::addTextSource,
                        onDeleteSource = vm::deleteSource
                    )
                    AppTab.NOTES -> NotesScreen(
                        notes = state.notes,
                        onSaveNote = vm::saveNote,
                        onDeleteNote = vm::deleteNote,
                        onExportNotes = vm::exportNotesToUri
                    )
                    AppTab.STUDY -> Column(Modifier.fillMaxSize()) {
                        TextTabStrip(
                            options = listOf("Flashcards", "Quiz", "Summary"),
                            selectedIndex = studySubTab,
                            onSelect = { studySubTab = it }
                        )
                        Box(Modifier.weight(1f)) {
                            when (studySubTab) {
                                0 -> FlashcardsScreen(
                                    cards = state.flashcards,
                                    isGenerating = state.isGenerating,
                                    onAddCard = vm::addFlashcard,
                                    onGenerateAi = vm::generateFlashcardsWithAi,
                                    onReview = vm::reviewFlashcard,
                                    onDeleteCard = vm::deleteFlashcard
                                )
                                1 -> TestsScreen(
                                    questions = state.quizQuestions,
                                    attempts = state.quizAttempts,
                                    isGenerating = state.isGenerating,
                                    onAddQuestion = vm::addQuizQuestion,
                                    onGenerateAi = vm::generateQuizWithAi,
                                    onDeleteQuestion = vm::deleteQuizQuestion,
                                    onSubmitAttempt = vm::submitQuizAttempt
                                )
                                else -> SynthesisScreen(
                                    activeMode = state.synthesisMode,
                                    output = state.synthesisOutput,
                                    isGenerating = state.isGenerating,
                                    onRun = vm::runSynthesis,
                                    onSaveAsNote = { title, body ->
                                        vm.saveNote(null, title, body)
                                        activeTab = AppTab.NOTES
                                    }
                                )
                            }
                        }
                    }
                    AppTab.CHAT -> Column(Modifier.fillMaxSize()) {
                        TextTabStrip(
                            options = listOf("Chat", "Troubleshoot"),
                            selectedIndex = chatSubTab,
                            onSelect = { chatSubTab = it }
                        )
                        Box(Modifier.weight(1f)) {
                            if (chatSubTab == 0) {
                                ChatScreen(
                                    messages = state.chatMessages,
                                    streamingDraft = state.streamingDraft,
                                    streamingModelLabel = state.streamingModelLabel,
                                    aiConfig = state.aiConfig,
                                    isSending = state.isSendingChat,
                                    onSend = vm::sendChatMessage,
                                    onStop = vm::stopStreamingChat,
                                    onClear = vm::clearChat,
                                    onSwitchProvider = vm::switchProviderQuick,
                                    onOpenSettings = { showApiKeysSheet = true }
                                )
                            } else {
                                TroubleshootingScreen(
                                    cases = state.troubleshootingCases,
                                    activeCaseId = state.activeTroubleshootingCaseId,
                                    isAnalyzing = state.isTroubleshooting,
                                    aiConfig = state.aiConfig,
                                    onSelect = vm::selectTroubleshootingCase,
                                    onCreate = vm::createTroubleshootingCase,
                                    onRetry = vm::retryTroubleshootingAnalysis,
                                    onUpdateProgress = vm::updateTroubleshootingProgress,
                                    onDelete = vm::deleteTroubleshootingCase
                                )
                            }
                        }
                    }
                    AppTab.TOOLS -> MoreScreen(
                        workspaceName = state.activeWorkspace?.name ?: "Workspace",
                        analytics = state.analytics,
                        attempts = state.quizAttempts,
                        aiConfig = state.aiConfig,
                        globalQuery = state.globalQuery,
                        globalResults = state.globalResults,
                        pomodoroModeLabel = state.pomodoroModeLabel,
                        pomodoroDurationSec = state.pomodoroDurationSec,
                        pomodoroRemainingSec = state.pomodoroRemainingSec,
                        isPomodoroRunning = state.isPomodoroRunning,
                        onGlobalSearchChange = vm::updateGlobalSearch,
                        onPomodoroPreset = vm::setPomodoroPreset,
                        onTogglePomodoro = vm::togglePomodoro,
                        onResetPomodoro = vm::resetPomodoro,
                        onOpenApiKeys = { showApiKeysSheet = true },
                        onExportUri = vm::exportWorkspaceToUri,
                        syncMode = state.syncMode,
                        pairedDevices = state.pairedDevices,
                        pendingSyncRequests = state.pendingSyncRequests,
                        activePairing = state.activePairing,
                        isSyncWorking = state.isSyncWorking,
                        onSetSyncMode = vm::setSyncMode,
                        onStartPairing = vm::startSyncPairing,
                        onPairWithPeer = { uri, otp, onSuccess -> vm.pairWithPeer(uri, otp, onSuccess) },
                        onSyncNow = vm::syncNowWithPeer,
                        onApprovePending = vm::approvePendingSync,
                        onRejectPending = vm::rejectPendingSync,
                        onRemovePeer = vm::removePairedPeer
                    )
                }
            }
        }
    }

    state.availableUpdate?.let { update ->
        AlertDialog(
            onDismissRequest = { vm.dismissAvailableUpdate(update.latestVersion) },
            title = { Text("Update available") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "v${update.currentVersion} → v${update.latestVersion}",
                        style = MaterialTheme.typography.labelLarge,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = "A newer version of Learn&Test is available on GitHub Releases.",
                        style = MaterialTheme.typography.bodyMedium
                    )
                    if (update.releaseNotes.isNotBlank()) {
                        Text(
                            text = update.releaseNotes,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 8,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        runCatching {
                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(update.releaseUrl)))
                        }
                        vm.dismissAvailableUpdate(update.latestVersion)
                    }
                ) {
                    Text("Download")
                }
            },
            dismissButton = {
                TextButton(onClick = { vm.dismissAvailableUpdate(update.latestVersion) }) {
                    Text("Later")
                }
            }
        )
    }

    if (showWorkspacesSheet) {
        WorkspacesBottomSheet(
            state = state,
            onSelect = {
                vm.selectWorkspace(it)
                showWorkspacesSheet = false
            },
            onCreate = vm::createWorkspace,
            onDelete = vm::deleteWorkspace,
            onDismiss = { showWorkspacesSheet = false }
        )
    }

    if (showApiKeysSheet) {
        ApiKeysBottomSheet(
            config = state.aiConfig,
            onSave = { type, endpoint, model, key, enableFallback, fbType ->
                vm.saveAiConfig(type, endpoint, model, key, enableFallback, fbType)
                showApiKeysSheet = false
            },
            onClearKey = vm::clearApiKey,
            onDismiss = { showApiKeysSheet = false }
        )
    }
}

@Composable
private fun BannerBar(text: String, isError: Boolean, onDismiss: () -> Unit) {
    Surface(
        color = if (isError) MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer,
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = text,
                style = MaterialTheme.typography.bodySmall,
                color = if (isError) MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onPrimaryContainer,
                modifier = Modifier.weight(1f)
            )
            IconButton(onClick = onDismiss, modifier = Modifier.size(24.dp)) {
                Icon(Icons.Outlined.Close, contentDescription = "Dismiss", modifier = Modifier.size(16.dp))
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun WorkspacesBottomSheet(
    state: MainUiState,
    onSelect: (String) -> Unit,
    onCreate: (String, String) -> Unit,
    onDelete: (String) -> Unit,
    onDismiss: () -> Unit
) {
    var name by remember { mutableStateOf("") }
    var desc by remember { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(bottom = 28.dp)
        ) {
            Text("Workspaces", style = MaterialTheme.typography.titleLarge, modifier = Modifier.padding(horizontal = 20.dp))
            Spacer(Modifier.height(10.dp))
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            state.workspaces.forEach { ws ->
                val isActive = ws.id == state.activeWorkspace?.id
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onSelect(ws.id) }
                        .padding(start = 20.dp, end = 8.dp, top = 12.dp, bottom = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            ws.name,
                            style = MaterialTheme.typography.titleSmall,
                            fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
                            color = if (isActive) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onBackground
                        )
                        if (ws.description.isNotBlank()) {
                            Text(ws.description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                    if (isActive) {
                        Icon(Icons.Outlined.Check, contentDescription = "Active", tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                    }
                    if (state.workspaces.size > 1) {
                        IconButton(onClick = { onDelete(ws.id) }) {
                            Icon(Icons.Outlined.DeleteOutline, contentDescription = "Delete workspace", modifier = Modifier.size(18.dp))
                        }
                    } else {
                        Spacer(Modifier.width(12.dp))
                    }
                }
                HorizontalDivider(modifier = Modifier.padding(horizontal = 20.dp), color = MaterialTheme.colorScheme.outlineVariant)
            }
            Column(
                modifier = Modifier.padding(horizontal = 20.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                SectionTitle("New workspace")
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name") }, singleLine = true, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = desc, onValueChange = { desc = it }, label = { Text("Description (optional)") }, singleLine = true, shape = RoundedCornerShape(8.dp), modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = {
                        onCreate(name, desc)
                        name = ""
                        desc = ""
                    },
                    enabled = name.isNotBlank(),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("Create workspace") }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ApiKeysBottomSheet(
    config: AIConfig,
    onSave: (AIProviderType, String, String, String?, Boolean, AIProviderType?) -> Unit,
    onClearKey: (AIProviderType) -> Unit,
    onDismiss: () -> Unit
) {
    var selectedType by remember { mutableStateOf(config.providerType) }
    var endpoint by remember { mutableStateOf(config.endpoint) }
    var model by remember { mutableStateOf(config.model) }
    var enableFallback by remember { mutableStateOf(config.enableFallback) }
    var fallbackType by remember { mutableStateOf(config.fallbackProviderType) }
    var apiKey by remember { mutableStateOf("") }

    val selectedHasKey = selectedType in config.configuredProviders

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(bottom = 28.dp)
        ) {
            Column(modifier = Modifier.padding(horizontal = 20.dp)) {
                Text("API keys", style = MaterialTheme.typography.titleLarge)
                Spacer(Modifier.height(2.dp))
                Text(
                    "HTTPS only. Keys are encrypted on this device with Android Keystore.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Spacer(Modifier.height(12.dp))
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

            // Flat hairline-divided provider list
            AIProviderType.entries.forEach { type ->
                val isSelected = type == selectedType
                val hasKey = type in config.configuredProviders
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable {
                            selectedType = type
                            endpoint = type.defaultEndpoint
                            model = type.defaultModel
                            apiKey = ""
                        }
                        .padding(horizontal = 20.dp, vertical = 13.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = type.label,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Normal,
                        color = if (isSelected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onBackground
                    )
                    Text(
                        text = when {
                            hasKey -> "Saved"
                            isSelected -> "Selected"
                            else -> "—"
                        },
                        style = MaterialTheme.typography.labelMedium,
                        color = if (hasKey) BrandColors.EmeraldDeep else MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                HorizontalDivider(modifier = Modifier.padding(horizontal = 20.dp), color = MaterialTheme.colorScheme.outlineVariant)
            }

            Column(
                modifier = Modifier.padding(horizontal = 20.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                OutlinedTextField(
                    value = apiKey,
                    onValueChange = { apiKey = it },
                    label = { Text(if (selectedHasKey) "Replace ${selectedType.shortName} key" else selectedType.keyHint) },
                    singleLine = true,
                    visualTransformation = PasswordVisualTransformation(),
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                if (selectedHasKey) {
                    TextButton(onClick = { onClearKey(selectedType) }) {
                        Text("Remove saved ${selectedType.shortName} key", color = BrandColors.Ruby)
                    }
                }
                OutlinedTextField(
                    value = model,
                    onValueChange = { model = it },
                    label = { Text("Model") },
                    singleLine = true,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                if (selectedType.modelPresets.isNotEmpty()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        selectedType.modelPresets.forEach { preset ->
                            FilterChip(
                                selected = model == preset,
                                onClick = { model = preset },
                                label = { Text(preset, maxLines = 1) }
                            )
                        }
                    }
                }
                if (selectedType == AIProviderType.CUSTOM_HTTPS) {
                    OutlinedTextField(
                        value = endpoint,
                        onValueChange = { endpoint = it },
                        label = { Text("HTTPS base URL") },
                        singleLine = true,
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                }

                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Backup key fallback", style = MaterialTheme.typography.titleSmall)
                        Text(
                            "Try another saved key if the active provider fails",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Switch(checked = enableFallback, onCheckedChange = { enableFallback = it })
                }
                if (enableFallback) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        AIProviderType.entries.filter { it != selectedType }.forEach { fb ->
                            FilterChip(
                                selected = fallbackType == fb,
                                onClick = { fallbackType = fb },
                                label = { Text(fb.shortName, maxLines = 1) }
                            )
                        }
                    }
                }

                Button(
                    onClick = {
                        onSave(
                            selectedType,
                            endpoint,
                            model,
                            apiKey.takeIf { it.isNotBlank() },
                            enableFallback,
                            fallbackType
                        )
                    },
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier.fillMaxWidth().height(48.dp)
                ) {
                    Text("Save")
                }
            }
        }
    }
}
