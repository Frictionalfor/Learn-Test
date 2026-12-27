package com.learntest.app.ui

import android.app.Application
import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.learntest.app.ai.AIClient
import com.learntest.app.data.AppUpdateInfo
import com.learntest.app.data.DeviceSyncManager
import com.learntest.app.data.UpdateChecker
import com.learntest.app.data.DocumentParser
import com.learntest.app.data.KeystoreSecretStore
import com.learntest.app.data.LearnTestDatabase
import com.learntest.app.data.LearnTestRepository
import com.learntest.app.data.NoteExportFormat
import com.learntest.app.data.NoteExporter
import com.learntest.app.data.PairedDevice
import com.learntest.app.data.PendingSyncRequest
import com.learntest.app.data.SyncMode
import com.learntest.app.data.SyncPairingSession
import com.learntest.app.domain.AIConfig
import com.learntest.app.domain.AIGenerators
import com.learntest.app.domain.AIProviderType
import com.learntest.app.domain.AnalyticsSummary
import com.learntest.app.domain.ChatCitation
import com.learntest.app.domain.ChatMessage
import com.learntest.app.domain.Flashcard
import com.learntest.app.domain.GlobalSearchHit
import com.learntest.app.domain.QuizAttempt
import com.learntest.app.domain.QuizQuestion
import com.learntest.app.domain.ReviewRating
import com.learntest.app.domain.SourceChunk
import com.learntest.app.domain.StudyNote
import com.learntest.app.domain.StudySource
import com.learntest.app.domain.TroubleshootingCase
import com.learntest.app.domain.SynthesisMode
import com.learntest.app.domain.Workspace
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.OutputStreamWriter

data class MainUiState(
    val workspaces: List<Workspace> = emptyList(),
    val activeWorkspace: Workspace? = null,
    val sources: List<StudySource> = emptyList(),
    val searchQuery: String = "",
    val searchResults: List<SourceChunk> = emptyList(),
    val globalQuery: String = "",
    val globalResults: List<GlobalSearchHit> = emptyList(),
    val notes: List<StudyNote> = emptyList(),
    val flashcards: List<Flashcard> = emptyList(),
    val quizQuestions: List<QuizQuestion> = emptyList(),
    val quizAttempts: List<QuizAttempt> = emptyList(),
    val analytics: AnalyticsSummary = AnalyticsSummary(),
    val chatMessages: List<ChatMessage> = emptyList(),
    val troubleshootingCases: List<TroubleshootingCase> = emptyList(),
    val activeTroubleshootingCaseId: String? = null,
    val isTroubleshooting: Boolean = false,
    val streamingDraft: String = "",
    val streamingModelLabel: String = "",
    val isSendingChat: Boolean = false,
    val isGenerating: Boolean = false,
    val synthesisOutput: String = "",
    val synthesisMode: SynthesisMode = SynthesisMode.SUMMARY,
    val aiConfig: AIConfig = AIConfig(),
    // Pomodoro state
    val pomodoroModeLabel: String = "Focus",
    val pomodoroDurationSec: Int = 25 * 60,
    val pomodoroRemainingSec: Int = 25 * 60,
    val isPomodoroRunning: Boolean = false,
    // Device sync state
    val syncMode: SyncMode = SyncMode.ASK,
    val pairedDevices: List<PairedDevice> = emptyList(),
    val pendingSyncRequests: List<PendingSyncRequest> = emptyList(),
    val activePairing: SyncPairingSession? = null,
    val isSyncWorking: Boolean = false,
    val availableUpdate: AppUpdateInfo? = null,
    val statusBanner: String? = null,
    val errorBanner: String? = null
)

class MainViewModel(application: Application) : AndroidViewModel(application) {

    private val database = LearnTestDatabase(application.applicationContext)
    private val repository = LearnTestRepository(database)
    private val secretStore = KeystoreSecretStore(application.applicationContext)
    private val settingsPrefs = application.getSharedPreferences(SETTINGS_PREFS, Context.MODE_PRIVATE)

    private val _uiState = MutableStateFlow(MainUiState())
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()

    private val syncManager: DeviceSyncManager by lazy {
        DeviceSyncManager(
            context = application.applicationContext,
            secretStore = secretStore,
            buildLocalPayload = { wsId ->
                repository.buildSyncPayload(wsId, syncManager.deviceId, syncManager.deviceName)
            },
            applyIncomingPayload = { wsId, payload ->
                repository.applySyncPayload(wsId, payload)
            },
            getActiveWorkspaceId = { _uiState.value.activeWorkspace?.id },
            onStateChanged = {
                viewModelScope.launch(Dispatchers.IO) {
                    val wsId = _uiState.value.activeWorkspace?.id
                    refreshSyncState()
                    if (wsId != null) refreshWorkspace(wsId)
                }
            }
        )
    }

    private var chatJob: Job? = null
    private var pomodoroJob: Job? = null

    init {
        viewModelScope.launch(Dispatchers.IO) {
            val active = repository.ensureDefaultWorkspace()
            val config = loadAiConfig()
            refreshWorkspace(active.id, config)
            refreshSyncState()
            checkForUpdatesInBackground()
        }
    }

    private fun currentAppVersion(): String = runCatching {
        val ctx = getApplication<Application>()
        ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: "1.0.0"
    }.getOrDefault("1.0.0")

    fun checkForUpdatesInBackground() {
        viewModelScope.launch(Dispatchers.IO) {
            val current = currentAppVersion()
            val dismissed = settingsPrefs.getString(KEY_DISMISSED_UPDATE, null)
            val info = UpdateChecker.checkLatestRelease(current)
            if (info != null && info.updateAvailable && info.latestVersion != dismissed) {
                _uiState.update { it.copy(availableUpdate = info) }
            }
        }
    }

    fun dismissAvailableUpdate(version: String) {
        settingsPrefs.edit().putString(KEY_DISMISSED_UPDATE, version).apply()
        _uiState.update { it.copy(availableUpdate = null) }
    }

    private fun refreshSyncState() {
        _uiState.update {
            it.copy(
                syncMode = syncManager.getSyncMode(),
                pairedDevices = syncManager.getPairedDevices(),
                pendingSyncRequests = syncManager.getPendingRequests(),
                activePairing = syncManager.activePairing
            )
        }
    }

    private fun loadAiConfig(): AIConfig {
        val typeName = settingsPrefs.getString(KEY_PROVIDER, AIProviderType.GEMINI.name)
        val type = runCatching { AIProviderType.valueOf(typeName ?: AIProviderType.GEMINI.name) }
            .getOrDefault(AIProviderType.GEMINI)
        val endpoint = settingsPrefs.getString(KEY_ENDPOINT, type.defaultEndpoint) ?: type.defaultEndpoint
        val model = settingsPrefs.getString(KEY_MODEL, type.defaultModel) ?: type.defaultModel
        val enableFallback = settingsPrefs.getBoolean(KEY_FALLBACK_ENABLED, true)
        val fbName = settingsPrefs.getString(KEY_FALLBACK_PROVIDER, "")
        val fbType = fbName?.takeIf { it.isNotBlank() }?.let { runCatching { AIProviderType.valueOf(it) }.getOrNull() }
        val configured = AIProviderType.entries.filter { secretStore.hasApiKey(apiKeyAlias(it)) }.toSet()
        return AIConfig(
            providerType = type,
            endpoint = endpoint.ifBlank { type.defaultEndpoint },
            model = model.ifBlank { type.defaultModel },
            configuredProviders = configured,
            enableFallback = enableFallback,
            fallbackProviderType = fbType
        )
    }

    private fun apiKeyAlias(type: AIProviderType): String = "api_key_${type.name.lowercase()}"

    private suspend fun refreshWorkspace(workspaceId: String, configOverride: AIConfig? = null) {
        val workspaces = repository.listWorkspaces()
        val active = workspaces.find { it.id == workspaceId } ?: workspaces.firstOrNull()
        val id = active?.id
        val query = _uiState.value.searchQuery
        val gQuery = _uiState.value.globalQuery

        val sources = id?.let { repository.listSources(it) }.orEmpty()
        val results = if (id != null && query.isNotBlank()) repository.searchChunks(id, query, 8) else emptyList()
        val gResults = if (id != null && gQuery.isNotBlank()) repository.globalSearch(id, gQuery) else emptyList()
        val notes = id?.let { repository.listNotes(it) }.orEmpty()
        val cards = id?.let { repository.listFlashcards(it) }.orEmpty()
        val questions = id?.let { repository.listQuizQuestions(it) }.orEmpty()
        val attempts = id?.let { repository.listQuizAttempts(it) }.orEmpty()
        val analytics = id?.let { repository.computeAnalytics(it) } ?: AnalyticsSummary()
        val messages = id?.let { repository.listChatMessages(it) }.orEmpty()
        val troubleshootingCases = id?.let { repository.listTroubleshootingCases(it) }.orEmpty()
        val activeTroubleshootingCaseId = _uiState.value.activeTroubleshootingCaseId
            ?.takeIf { caseId -> troubleshootingCases.any { it.id == caseId } }

        _uiState.update {
            it.copy(
                workspaces = workspaces,
                activeWorkspace = active,
                sources = sources,
                searchResults = results,
                globalResults = gResults,
                notes = notes,
                flashcards = cards,
                quizQuestions = questions,
                quizAttempts = attempts,
                analytics = analytics,
                chatMessages = messages,
                troubleshootingCases = troubleshootingCases,
                activeTroubleshootingCaseId = activeTroubleshootingCaseId,
                aiConfig = configOverride ?: it.aiConfig
            )
        }
    }

    private suspend fun refreshTroubleshootingCases(workspaceId: String) {
        val cases = withContext(Dispatchers.IO) {
            repository.listTroubleshootingCases(workspaceId)
        }
        _uiState.update { state ->
            if (state.activeWorkspace?.id != workspaceId) {
                state
            } else {
                state.copy(
                    troubleshootingCases = cases,
                    activeTroubleshootingCaseId = state.activeTroubleshootingCaseId
                        ?.takeIf { caseId -> cases.any { it.id == caseId } }
                )
            }
        }
    }

    fun selectWorkspace(workspaceId: String) {
        viewModelScope.launch(Dispatchers.IO) { refreshWorkspace(workspaceId) }
    }

    fun createWorkspace(name: String, description: String) {
        if (name.isBlank()) return
        viewModelScope.launch(Dispatchers.IO) {
            val ws = repository.createWorkspace(name, description)
            refreshWorkspace(ws.id)
        }
    }

    fun deleteWorkspace(workspaceId: String) {
        viewModelScope.launch(Dispatchers.IO) {
            if (_uiState.value.workspaces.size <= 1) {
                _uiState.update { it.copy(errorBanner = "Keep at least one workspace.") }
                return@launch
            }
            repository.deleteWorkspace(workspaceId)
            val fallback = repository.listWorkspaces().first()
            refreshWorkspace(fallback.id)
        }
    }

    fun updateSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            val results = if (query.isBlank()) emptyList() else repository.searchChunks(wsId, query, 8)
            _uiState.update { it.copy(searchResults = results) }
        }
    }

    fun updateGlobalSearch(query: String) {
        _uiState.update { it.copy(globalQuery = query) }
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            val hits = if (query.isBlank()) emptyList() else repository.globalSearch(wsId, query)
            _uiState.update { it.copy(globalResults = hits) }
        }
    }

    fun importDocument(uri: Uri) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            runCatching {
                val context = getApplication<Application>().applicationContext
                val name = queryDisplayName(uri) ?: "imported.txt"
                val ext = name.substringAfterLast('.', "txt").lowercase()
                val text = context.contentResolver.openInputStream(uri)?.use { stream ->
                    DocumentParser.extractText(context, name, stream)
                } ?: error("Unable to open selected document.")
                if (text.isBlank()) {
                    error("No readable text found in $name.")
                }
                repository.addSource(wsId, name, ext, text)
            }.onSuccess { src ->
                refreshWorkspace(wsId)
                _uiState.update {
                    it.copy(
                        statusBanner = "Imported ${src.title} (${src.chunkCount} chunk(s))",
                        errorBanner = null
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(errorBanner = err.message ?: "Import failed") }
            }
        }
    }

    fun addTextSource(title: String, content: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        if (content.isBlank()) return
        viewModelScope.launch(Dispatchers.IO) {
            try {
                val src = repository.addSource(wsId, title.ifBlank { "Pasted Source" }, "md", content)
                refreshWorkspace(wsId)
                _uiState.update {
                    it.copy(
                        statusBanner = "Indexed ${src.title} (${src.chunkCount} chunk(s))",
                        errorBanner = null
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (err: Exception) {
                _uiState.update {
                    it.copy(errorBanner = err.message ?: "Could not index text source.")
                }
            }
        }
    }

    fun deleteSource(sourceId: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            repository.deleteSource(sourceId)
            refreshWorkspace(wsId)
        }
    }

    fun saveNote(existingId: String?, title: String, content: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        if (title.isBlank() && content.isBlank()) return
        viewModelScope.launch(Dispatchers.IO) {
            if (existingId == null) repository.addNote(wsId, title, content) else repository.updateNote(existingId, title, content)
            refreshWorkspace(wsId)
            _uiState.update { it.copy(statusBanner = "Note saved") }
        }
    }

    fun deleteNote(noteId: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            repository.deleteNote(noteId)
            refreshWorkspace(wsId)
        }
    }

    fun addFlashcard(front: String, back: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        if (front.isBlank() || back.isBlank()) return
        viewModelScope.launch(Dispatchers.IO) {
            repository.addFlashcard(wsId, front, back)
            refreshWorkspace(wsId)
        }
    }

    fun reviewFlashcard(card: Flashcard, rating: ReviewRating) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            val updated = repository.reviewFlashcard(card, rating)
            refreshWorkspace(wsId)
            _uiState.update { it.copy(statusBanner = "Next review in ${updated.intervalDays} day(s)") }
        }
    }

    fun deleteFlashcard(cardId: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            repository.deleteFlashcard(cardId)
            refreshWorkspace(wsId)
        }
    }

    fun generateFlashcardsWithAi(topic: String, count: Int) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        if (_uiState.value.isGenerating) return
        viewModelScope.launch {
            _uiState.update { it.copy(isGenerating = true, errorBanner = null, statusBanner = "Generating $count flashcard(s)…") }
            val result = withContext(Dispatchers.IO) {
                val chunks = repository.searchChunks(wsId, topic, 6)
                val prompt = AIGenerators.buildFlashcardsPrompt(topic.ifBlank { "workspace notes" }, count, chunks)
                AIClient.askRawPrompt(prompt, _uiState.value.aiConfig) { secretStore.readApiKey(apiKeyAlias(it)) }
                    .map { reply ->
                        val parsed = AIGenerators.parseAndValidateFlashcards(wsId, reply.text, count)
                        parsed.cards.forEach { repository.insertFlashcard(it) }
                        refreshWorkspace(wsId)
                        Triple(parsed, reply.modelLabel, reply.usedFallback)
                    }
            }
            result.onSuccess { (parsed, label, fb) ->
                val msg = parsed.warning ?: "Added ${parsed.cards.size} flashcards via $label" + if (fb) " (fallback)" else ""
                _uiState.update {
                    it.copy(
                        statusBanner = if (parsed.cards.isNotEmpty()) "Added ${parsed.cards.size} flashcard(s)" else null,
                        errorBanner = if (parsed.warning != null) msg else null
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(errorBanner = err.message ?: "Flashcard generation failed") }
            }
            _uiState.update { it.copy(isGenerating = false) }
        }
    }

    fun addQuizQuestion(prompt: String, options: List<String>, correctIndex: Int, explanation: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        val cleaned = options.map { it.trim() }.filter { it.isNotEmpty() }
        if (prompt.isBlank() || cleaned.size < 2) return
        viewModelScope.launch(Dispatchers.IO) {
            repository.addQuizQuestion(wsId, prompt, cleaned, correctIndex, explanation)
            refreshWorkspace(wsId)
        }
    }

    fun generateQuizWithAi(topic: String, count: Int) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        if (_uiState.value.isGenerating) return
        viewModelScope.launch {
            _uiState.update { it.copy(isGenerating = true, errorBanner = null, statusBanner = "Generating $count quiz question(s)…") }
            val result = withContext(Dispatchers.IO) {
                val chunks = repository.searchChunks(wsId, topic, 6)
                val prompt = AIGenerators.buildQuizPrompt(topic.ifBlank { "workspace notes" }, count, chunks)
                AIClient.askRawPrompt(prompt, _uiState.value.aiConfig) { secretStore.readApiKey(apiKeyAlias(it)) }
                    .map { reply ->
                        val parsed = AIGenerators.parseAndValidateQuiz(wsId, reply.text, count)
                        parsed.questions.forEach { repository.insertQuizQuestion(it) }
                        refreshWorkspace(wsId)
                        Triple(parsed, reply.modelLabel, reply.usedFallback)
                    }
            }
            result.onSuccess { (parsed, label, fb) ->
                _uiState.update {
                    it.copy(
                        statusBanner = if (parsed.questions.isNotEmpty()) "Added ${parsed.questions.size} question(s) via $label" + if (fb) " (fallback)" else "" else null,
                        errorBanner = parsed.warning
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(errorBanner = err.message ?: "Quiz generation failed") }
            }
            _uiState.update { it.copy(isGenerating = false) }
        }
    }

    fun deleteQuizQuestion(questionId: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            repository.deleteQuizQuestion(questionId)
            refreshWorkspace(wsId)
        }
    }

    fun submitQuizAttempt(score: Int, total: Int) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        if (total <= 0) return
        viewModelScope.launch(Dispatchers.IO) {
            repository.recordQuizAttempt(wsId, score, total)
            refreshWorkspace(wsId)
            _uiState.update { it.copy(statusBanner = "Quiz saved: $score / $total") }
        }
    }

    fun runSynthesis(mode: SynthesisMode, topic: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        if (_uiState.value.isGenerating) return
        viewModelScope.launch {
            _uiState.update { it.copy(isGenerating = true, synthesisMode = mode, errorBanner = null) }
            val res = withContext(Dispatchers.IO) {
                val chunks = repository.searchChunks(wsId, topic, 6)
                val prompt = AIGenerators.buildSynthesisPrompt(mode, topic, chunks)
                AIClient.askRawPrompt(prompt, _uiState.value.aiConfig) { secretStore.readApiKey(apiKeyAlias(it)) }
            }
            res.onSuccess { reply ->
                _uiState.update {
                    it.copy(
                        synthesisOutput = reply.text,
                        statusBanner = "${mode.label} ready (${reply.modelLabel})"
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(errorBanner = err.message ?: "Synthesis failed") }
            }
            _uiState.update { it.copy(isGenerating = false) }
        }
    }

    fun sendChatMessage(question: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        val trimmed = question.trim()
        if (trimmed.isEmpty() || _uiState.value.isSendingChat) return

        chatJob = viewModelScope.launch {
            val config = _uiState.value.aiConfig
            _uiState.update {
                it.copy(
                    isSendingChat = true,
                    streamingDraft = "",
                    streamingModelLabel = "${config.providerType.shortName} · ${config.model}",
                    errorBanner = null
                )
            }
            val result = withContext(Dispatchers.IO) {
                repository.addChatMessage(wsId, "user", trimmed)
                val chunks = repository.searchChunks(wsId, trimmed, limit = 4)
                val citations = chunks.map { ChatCitation(it.sourceTitle, it.chunkIndex, it.content.take(200)) }
                refreshWorkspace(wsId)
                val res = AIClient.streamAsk(
                    question = trimmed,
                    retrievedChunks = chunks,
                    config = config,
                    apiKeyResolver = { secretStore.readApiKey(apiKeyAlias(it)) },
                    isCancelled = { chatJob?.isActive != true },
                    onToken = { delta ->
                        _uiState.update { s -> s.copy(streamingDraft = s.streamingDraft + delta) }
                    }
                )
                res.onSuccess { reply ->
                    if (reply.text.isNotBlank()) {
                        val modelTag = reply.modelLabel + if (reply.usedFallback) " (fallback)" else ""
                        repository.addChatMessage(wsId, "assistant", reply.text, modelTag, citations)
                    }
                }
                refreshWorkspace(wsId)
                res
            }
            result.onFailure { err ->
                val partial = _uiState.value.streamingDraft.trim()
                if (partial.isNotEmpty()) {
                    withContext(Dispatchers.IO) {
                        repository.addChatMessage(wsId, "assistant", "$partial\n\n*(stopped)*", _uiState.value.streamingModelLabel)
                        refreshWorkspace(wsId)
                    }
                } else {
                    _uiState.update { it.copy(errorBanner = err.message ?: "AI request failed") }
                }
            }
            _uiState.update { it.copy(isSendingChat = false, streamingDraft = "", streamingModelLabel = "") }
        }
    }

    fun stopStreamingChat() {
        chatJob?.cancel()
        chatJob = null
        _uiState.update { it.copy(isSendingChat = false, statusBanner = "Generation stopped") }
    }

    fun clearChat() {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            repository.clearChat(wsId)
            refreshWorkspace(wsId)
        }
    }

    fun selectTroubleshootingCase(caseId: String?) {
        _uiState.update { it.copy(activeTroubleshootingCaseId = caseId) }
    }

    fun createTroubleshootingCase(
        title: String,
        problem: String,
        expectedBehavior: String,
        observedBehavior: String
    ) {
        val workspaceId = _uiState.value.activeWorkspace?.id ?: return
        val cleanedTitle = title.trim()
        val cleanedProblem = problem.trim()
        if (cleanedTitle.isEmpty() || cleanedProblem.isEmpty() || _uiState.value.isTroubleshooting) return

        viewModelScope.launch {
            _uiState.update {
                it.copy(isTroubleshooting = true, errorBanner = null, statusBanner = "Saving investigation…")
            }
            try {
                val record = withContext(Dispatchers.IO) {
                    repository.createTroubleshootingCase(
                        workspaceId,
                        cleanedTitle,
                        cleanedProblem,
                        expectedBehavior,
                        observedBehavior
                    )
                }
                if (_uiState.value.activeWorkspace?.id == workspaceId) {
                    _uiState.update { it.copy(activeTroubleshootingCaseId = record.id) }
                    refreshTroubleshootingCases(workspaceId)
                }
                analyzeTroubleshootingCaseInternal(record.id, workspaceId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (err: Exception) {
                if (_uiState.value.activeWorkspace?.id == workspaceId) {
                    _uiState.update {
                        it.copy(
                            statusBanner = null,
                            errorBanner = err.message ?: "Could not create the troubleshooting investigation."
                        )
                    }
                }
            } finally {
                _uiState.update { it.copy(isTroubleshooting = false) }
            }
        }
    }

    fun retryTroubleshootingAnalysis(caseId: String) {
        val workspaceId = _uiState.value.activeWorkspace?.id ?: return
        if (_uiState.value.isTroubleshooting) return
        viewModelScope.launch {
            _uiState.update { it.copy(isTroubleshooting = true, errorBanner = null) }
            try {
                analyzeTroubleshootingCaseInternal(caseId, workspaceId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (err: Exception) {
                if (_uiState.value.activeWorkspace?.id == workspaceId) {
                    _uiState.update {
                        it.copy(
                            statusBanner = null,
                            errorBanner = err.message ?: "Could not analyze the troubleshooting case."
                        )
                    }
                }
            } finally {
                _uiState.update { it.copy(isTroubleshooting = false) }
            }
        }
    }

    private suspend fun analyzeTroubleshootingCaseInternal(caseId: String, workspaceId: String) {
        val config = _uiState.value.aiConfig
        val result = withContext(Dispatchers.IO) {
            val record = repository.getTroubleshootingCase(caseId)
                ?: error("Troubleshooting investigation was not found.")
            if (record.workspaceId != workspaceId) {
                error("Troubleshooting investigation belongs to another workspace.")
            }
            val query = listOf(
                record.title,
                record.problem,
                record.expectedBehavior,
                record.observedBehavior
            ).filter { it.isNotBlank() }.joinToString("\n")
            val chunks = repository.searchChunks(workspaceId, query, limit = 6)
            val citations = chunks.map {
                ChatCitation(it.sourceTitle, it.chunkIndex, it.content.take(200))
            }
            val prompt = AIGenerators.buildTroubleshootingPrompt(
                record.title,
                record.problem,
                record.expectedBehavior,
                record.observedBehavior,
                chunks
            )
            AIClient.askRawPrompt(prompt, config) { secretStore.readApiKey(apiKeyAlias(it)) }
                .map { reply ->
                    if (reply.text.isBlank()) error("The selected model returned an empty analysis.")
                    repository.updateTroubleshootingAnalysis(caseId, reply.text, reply.modelLabel, citations)
                    reply
                }
        }
        if (_uiState.value.activeWorkspace?.id == workspaceId) {
            result.onSuccess { reply ->
                _uiState.update {
                    it.copy(statusBanner = "Troubleshooting analysis ready (${reply.modelLabel})", errorBanner = null)
                }
            }.onFailure { err ->
                _uiState.update {
                    it.copy(
                        statusBanner = "Investigation saved; diagnosis can be retried.",
                        errorBanner = err.message ?: "Troubleshooting analysis failed."
                    )
                }
            }
            refreshTroubleshootingCases(workspaceId)
        }
    }

    fun updateTroubleshootingProgress(caseId: String, status: String, outcome: String) {
        val workspaceId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            try {
                repository.updateTroubleshootingProgress(caseId, status, outcome)
                if (_uiState.value.activeWorkspace?.id == workspaceId) {
                    refreshTroubleshootingCases(workspaceId)
                    _uiState.update { it.copy(statusBanner = "Investigation updated", errorBanner = null) }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (err: Exception) {
                if (_uiState.value.activeWorkspace?.id == workspaceId) {
                    _uiState.update { it.copy(errorBanner = err.message ?: "Could not update investigation.") }
                }
            }
        }
    }

    fun deleteTroubleshootingCase(caseId: String) {
        val workspaceId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            try {
                repository.deleteTroubleshootingCase(caseId)
                if (_uiState.value.activeTroubleshootingCaseId == caseId) {
                    _uiState.update { it.copy(activeTroubleshootingCaseId = null) }
                }
                if (_uiState.value.activeWorkspace?.id == workspaceId) {
                    refreshTroubleshootingCases(workspaceId)
                    _uiState.update { it.copy(statusBanner = "Investigation deleted") }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (err: Exception) {
                if (_uiState.value.activeWorkspace?.id == workspaceId) {
                    _uiState.update { it.copy(errorBanner = err.message ?: "Could not delete investigation.") }
                }
            }
        }
    }

    fun switchProviderQuick(type: AIProviderType, model: String = type.defaultModel) {
        saveAiConfig(
            providerType = type,
            endpoint = type.defaultEndpoint,
            model = model,
            newApiKey = null,
            enableFallback = _uiState.value.aiConfig.enableFallback,
            fallbackProviderType = _uiState.value.aiConfig.fallbackProviderType
        )
    }

    fun saveAiConfig(
        providerType: AIProviderType,
        endpoint: String,
        model: String,
        newApiKey: String?,
        enableFallback: Boolean = _uiState.value.aiConfig.enableFallback,
        fallbackProviderType: AIProviderType? = _uiState.value.aiConfig.fallbackProviderType
    ) {
        viewModelScope.launch(Dispatchers.IO) {
            val cleanEndpoint = endpoint.trim().ifEmpty { providerType.defaultEndpoint }
            if (!cleanEndpoint.lowercase().startsWith("https://")) {
                _uiState.update { it.copy(errorBanner = "Only HTTPS API endpoints are allowed on Android.") }
                return@launch
            }
            settingsPrefs.edit()
                .putString(KEY_PROVIDER, providerType.name)
                .putString(KEY_ENDPOINT, cleanEndpoint)
                .putString(KEY_MODEL, model.trim().ifEmpty { providerType.defaultModel })
                .putBoolean(KEY_FALLBACK_ENABLED, enableFallback)
                .putString(KEY_FALLBACK_PROVIDER, fallbackProviderType?.name.orEmpty())
                .apply()

            if (newApiKey != null) {
                secretStore.saveApiKey(apiKeyAlias(providerType), newApiKey)
            }

            val updated = loadAiConfig()
            _uiState.update {
                it.copy(
                    aiConfig = updated,
                    statusBanner = if (updated.hasActiveKey) {
                        "Saved ${updated.providerType.shortName} · ${updated.model}"
                    } else {
                        "Selected ${updated.providerType.shortName} — add an API key to chat"
                    },
                    errorBanner = null
                )
            }
        }
    }

    fun clearApiKey(providerType: AIProviderType) {
        viewModelScope.launch(Dispatchers.IO) {
            secretStore.deleteApiKey(apiKeyAlias(providerType))
            val updated = loadAiConfig()
            _uiState.update { it.copy(aiConfig = updated, statusBanner = "Removed ${providerType.shortName} API key") }
        }
    }

    // Pomodoro timer controls
    fun setPomodoroPreset(label: String, minutes: Int) {
        pomodoroJob?.cancel()
        _uiState.update {
            it.copy(
                pomodoroModeLabel = label,
                pomodoroDurationSec = minutes * 60,
                pomodoroRemainingSec = minutes * 60,
                isPomodoroRunning = false
            )
        }
    }

    fun togglePomodoro() {
        if (_uiState.value.isPomodoroRunning) {
            pomodoroJob?.cancel()
            _uiState.update { it.copy(isPomodoroRunning = false) }
            return
        }
        _uiState.update { it.copy(isPomodoroRunning = true) }
        pomodoroJob = viewModelScope.launch {
            while (_uiState.value.pomodoroRemainingSec > 0) {
                delay(1_000L)
                _uiState.update { it.copy(pomodoroRemainingSec = (it.pomodoroRemainingSec - 1).coerceAtLeast(0)) }
            }
            val finished = _uiState.value
            _uiState.update { it.copy(isPomodoroRunning = false) }
            if (finished.pomodoroModeLabel == "Focus") {
                val wsId = finished.activeWorkspace?.id
                if (wsId != null) {
                    val mins = (finished.pomodoroDurationSec / 60).coerceAtLeast(1)
                    withContext(Dispatchers.IO) {
                        repository.recordStudySession(wsId, "pomodoro", mins)
                        refreshWorkspace(wsId)
                    }
                    _uiState.update { it.copy(statusBanner = "Logged ${mins}m focus session!") }
                }
            } else {
                _uiState.update { it.copy(statusBanner = "${finished.pomodoroModeLabel} complete!") }
            }
        }
    }

    fun resetPomodoro() {
        pomodoroJob?.cancel()
        _uiState.update { it.copy(pomodoroRemainingSec = it.pomodoroDurationSec, isPomodoroRunning = false) }
    }

    fun exportWorkspaceToUri(uri: Uri) {
        val ws = _uiState.value.activeWorkspace ?: return
        viewModelScope.launch(Dispatchers.IO) {
            runCatching {
                val json = repository.exportWorkspaceJson(ws)
                getApplication<Application>().contentResolver.openOutputStream(uri)?.use { stream ->
                    OutputStreamWriter(stream, Charsets.UTF_8).use { it.write(json) }
                } ?: error("Could not open destination file for backup.")
            }.onSuccess {
                _uiState.update { it.copy(statusBanner = "Exported backup JSON for ${ws.name}", errorBanner = null) }
            }.onFailure { err ->
                _uiState.update { it.copy(errorBanner = err.message ?: "Export failed") }
            }
        }
    }

    fun exportNotesToUri(uri: Uri, format: NoteExportFormat, singleNote: StudyNote?) {
        val ws = _uiState.value.activeWorkspace ?: return
        val targets = if (singleNote != null) listOf(singleNote) else _uiState.value.notes
        if (targets.isEmpty()) {
            _uiState.update { it.copy(errorBanner = "No notes to export.") }
            return
        }
        val title = singleNote?.title?.ifBlank { "Untitled Note" } ?: "${ws.name} Study Notes"
        viewModelScope.launch(Dispatchers.IO) {
            runCatching {
                val bytes = NoteExporter.export(title, targets, format)
                getApplication<Application>().contentResolver.openOutputStream(uri)?.use { stream ->
                    stream.write(bytes)
                } ?: error("Could not open destination file for export.")
            }.onSuccess {
                _uiState.update { it.copy(statusBanner = "Exported ${format.label}: $title", errorBanner = null) }
            }.onFailure { err ->
                _uiState.update { it.copy(errorBanner = err.message ?: "Note export failed") }
            }
        }
    }

    fun setSyncMode(mode: SyncMode) {
        viewModelScope.launch(Dispatchers.IO) {
            syncManager.setSyncMode(mode)
            refreshSyncState()
            _uiState.update { it.copy(statusBanner = "Sync mode: ${mode.label}", errorBanner = null) }
        }
    }

    private fun friendlySyncError(err: Throwable, action: String): String = when (err) {
        is SecurityException -> "Pairing verification failed. Check the 6-digit OTP and try again."
        is java.net.SocketTimeoutException -> "The other device didn’t respond in time. Check that both devices are on the same network."
        is java.net.ConnectException, is java.net.UnknownHostException, is java.net.NoRouteToHostException ->
            "Couldn’t reach the other device. Check that both devices are on the same network."
        is IllegalArgumentException -> "The pairing code looks invalid. Paste the full pairing URI and try again."
        else -> when (action) {
            "start" -> "Couldn’t start device pairing right now. Check your network connection and try again."
            "pair" -> "Couldn’t pair with the other device. Check that both devices are on the same network and try again."
            "approve" -> "Couldn’t apply incoming sync changes. Please try again."
            else -> "Couldn’t sync right now. Check that both devices are on the same network and try again."
        }
    }

    fun startSyncPairing() {
        viewModelScope.launch(Dispatchers.IO) {
            _uiState.update { it.copy(isSyncWorking = true, errorBanner = null) }
            runCatching {
                syncManager.startPairing()
            }.onSuccess {
                refreshSyncState()
                _uiState.update { it.copy(isSyncWorking = false, statusBanner = "Pairing QR & OTP ready.") }
            }.onFailure { err ->
                _uiState.update { it.copy(isSyncWorking = false, errorBanner = friendlySyncError(err, "start")) }
            }
        }
    }

    fun pairWithPeer(pairingUri: String, otp: String, onSuccess: () -> Unit = {}) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            _uiState.update { it.copy(isSyncWorking = true, errorBanner = null) }
            runCatching {
                syncManager.pairWithPeer(pairingUri, otp, wsId)
            }.onSuccess { res ->
                refreshWorkspace(wsId)
                refreshSyncState()
                val msg = when {
                    res.queued -> "Paired with ${res.peerName}. Incoming changes await approval."
                    res.summary != null -> "Synced with ${res.peerName}: +${res.summary.notesAdded} notes, +${res.summary.flashcardsAdded} cards."
                    else -> "Paired with ${res.peerName}."
                }
                _uiState.update { it.copy(isSyncWorking = false, statusBanner = msg) }
                withContext(Dispatchers.Main) { onSuccess() }
            }.onFailure { err ->
                _uiState.update { it.copy(isSyncWorking = false, errorBanner = friendlySyncError(err, "pair")) }
            }
        }
    }

    fun syncNowWithPeer(peerId: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            _uiState.update { it.copy(isSyncWorking = true, errorBanner = null) }
            runCatching {
                syncManager.syncNow(peerId, wsId)
            }.onSuccess { res ->
                refreshWorkspace(wsId)
                refreshSyncState()
                val msg = when {
                    res.queued -> "Incoming sync from ${res.peerName} awaits approval."
                    res.summary != null -> "Synced with ${res.peerName}: +${res.summary.notesAdded} notes, ~${res.summary.notesUpdated} updated."
                    else -> "Sync complete."
                }
                _uiState.update { it.copy(isSyncWorking = false, statusBanner = msg) }
            }.onFailure { err ->
                _uiState.update { it.copy(isSyncWorking = false, errorBanner = friendlySyncError(err, "sync")) }
            }
        }
    }

    fun approvePendingSync(requestId: String) {
        val wsId = _uiState.value.activeWorkspace?.id ?: return
        viewModelScope.launch(Dispatchers.IO) {
            runCatching {
                syncManager.approvePending(requestId, wsId)
            }.onSuccess { summary ->
                refreshWorkspace(wsId)
                refreshSyncState()
                _uiState.update {
                    it.copy(
                        statusBanner = "Applied sync from ${summary.peerName}: +${summary.notesAdded} notes, ~${summary.notesUpdated} updated.",
                        errorBanner = null
                    )
                }
            }.onFailure { err ->
                _uiState.update { it.copy(errorBanner = friendlySyncError(err, "approve")) }
            }
        }
    }

    fun rejectPendingSync(requestId: String) {
        viewModelScope.launch(Dispatchers.IO) {
            syncManager.rejectPending(requestId)
            refreshSyncState()
            _uiState.update { it.copy(statusBanner = "Declined incoming sync request.") }
        }
    }

    fun removePairedPeer(peerId: String) {
        viewModelScope.launch(Dispatchers.IO) {
            syncManager.removePeer(peerId)
            refreshSyncState()
        }
    }

    override fun onCleared() {
        syncManager.stopServer()
        super.onCleared()
    }

    fun dismissBanners() {
        _uiState.update { it.copy(statusBanner = null, errorBanner = null) }
    }

    private fun queryDisplayName(uri: Uri): String? {
        val resolver = getApplication<Application>().contentResolver
        return resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0) else null
        }
    }

    companion object {
        private const val SETTINGS_PREFS = "learntest_settings"
        private const val KEY_PROVIDER = "provider_type"
        private const val KEY_ENDPOINT = "endpoint"
        private const val KEY_MODEL = "model"
        private const val KEY_FALLBACK_ENABLED = "fallback_enabled"
        private const val KEY_FALLBACK_PROVIDER = "fallback_provider"
        private const val KEY_DISMISSED_UPDATE = "dismissed_update_version"
    }
}
