package com.learntest.app.domain

data class Workspace(
    val id: String,
    val name: String,
    val description: String,
    val createdAt: Long
)

data class StudySource(
    val id: String,
    val workspaceId: String,
    val title: String,
    val fileType: String,
    val content: String,
    val chunkCount: Int,
    val createdAt: Long
)

data class SourceChunk(
    val id: String,
    val sourceId: String,
    val workspaceId: String,
    val sourceTitle: String,
    val chunkIndex: Int,
    val content: String
)

data class StudyNote(
    val id: String,
    val workspaceId: String,
    val title: String,
    val content: String,
    val updatedAt: Long
)

data class Flashcard(
    val id: String,
    val workspaceId: String,
    val front: String,
    val back: String,
    val intervalDays: Int = 0,
    val repetitions: Int = 0,
    val easeFactor: Double = 2.5,
    val nextReviewAt: Long = 0L
)

data class QuizQuestion(
    val id: String,
    val workspaceId: String,
    val prompt: String,
    val options: List<String>,
    val correctIndex: Int,
    val explanation: String
)

data class QuizAttempt(
    val id: String,
    val workspaceId: String,
    val score: Int,
    val total: Int,
    val completedAt: Long
)

data class StudySession(
    val id: String,
    val workspaceId: String,
    val kind: String, // "pomodoro", "review", "quiz"
    val durationMinutes: Int,
    val completedAt: Long
)

data class AnalyticsSummary(
    val sourceCount: Int = 0,
    val chunkCount: Int = 0,
    val noteCount: Int = 0,
    val flashcardCount: Int = 0,
    val cardsDueCount: Int = 0,
    val totalReviews: Int = 0,
    val quizQuestionCount: Int = 0,
    val quizAttemptCount: Int = 0,
    val averageQuizPercent: Int = 0,
    val focusMinutes: Int = 0,
    val ftsEnabled: Boolean = false
)

enum class SearchHitType(val label: String) {
    SOURCE("Source"),
    NOTE("Note"),
    FLASHCARD("Card"),
    QUIZ("Quiz")
}

data class GlobalSearchHit(
    val id: String,
    val type: SearchHitType,
    val title: String,
    val snippet: String
)

data class ChatCitation(
    val sourceTitle: String,
    val chunkIndex: Int,
    val excerpt: String
)

data class ChatMessage(
    val id: String,
    val workspaceId: String,
    val role: String, // "user" or "assistant"
    val content: String,
    val modelLabel: String = "",
    val citations: List<ChatCitation> = emptyList(),
    val createdAt: Long
)

data class TroubleshootingCase(
    val id: String,
    val workspaceId: String,
    val title: String,
    val problem: String,
    val expectedBehavior: String,
    val observedBehavior: String,
    val analysis: String,
    val modelLabel: String,
    val citations: List<ChatCitation>,
    val status: String,
    val outcome: String,
    val createdAt: Long,
    val updatedAt: Long
)

enum class SynthesisMode(val label: String, val description: String) {
    SUMMARY("Summary", "Concise structured overview of key takeaways"),
    ELI5("Explain Simply", "Plain-language intuition with analogies"),
    ACADEMIC("Academic", "Formal analysis with technical definitions"),
    KEY_CONCEPTS("Key Concepts", "Glossary of core terms and relationships"),
    OUTLINE("Study Outline", "Hierarchical revision plan and checklist")
}

data class GeneratedQuizResult(
    val questions: List<QuizQuestion>,
    val requestedCount: Int,
    val skippedCount: Int,
    val warning: String? = null
)

data class GeneratedFlashcardsResult(
    val cards: List<Flashcard>,
    val requestedCount: Int,
    val skippedCount: Int,
    val warning: String? = null
)

/**
 * Android supports encrypted HTTPS API-key providers only (no local runtimes).
 */
enum class AIProviderType(
    val label: String,
    val shortName: String,
    val defaultEndpoint: String,
    val defaultModel: String,
    val modelPresets: List<String>,
    val keyHint: String
) {
    GEMINI(
        label = "Google Gemini",
        shortName = "Gemini",
        defaultEndpoint = "https://generativelanguage.googleapis.com",
        defaultModel = "gemini-2.5-flash",
        modelPresets = listOf("gemini-2.5-flash", "gemini-2.5-pro", "gemini-flash-lite-latest"),
        keyHint = "Paste Google AI Studio key"
    ),
    OPENAI(
        label = "OpenAI",
        shortName = "OpenAI",
        defaultEndpoint = "https://api.openai.com/v1",
        defaultModel = "gpt-4o-mini",
        modelPresets = listOf("gpt-4o-mini", "gpt-4o", "o3-mini"),
        keyHint = "Paste OpenAI key (sk-...)"
    ),
    ANTHROPIC(
        label = "Anthropic Claude",
        shortName = "Claude",
        defaultEndpoint = "https://api.anthropic.com/v1",
        defaultModel = "claude-3-5-sonnet-latest",
        modelPresets = listOf("claude-3-5-sonnet-latest", "claude-3-5-haiku-latest"),
        keyHint = "Paste Anthropic key (sk-ant-...)"
    ),
    OPENROUTER(
        label = "OpenRouter",
        shortName = "OpenRouter",
        defaultEndpoint = "https://openrouter.ai/api/v1",
        defaultModel = "openai/gpt-4o-mini",
        modelPresets = listOf("openai/gpt-4o-mini", "google/gemini-2.5-flash", "anthropic/claude-3.5-sonnet"),
        keyHint = "Paste OpenRouter key"
    ),
    CUSTOM_HTTPS(
        label = "Custom HTTPS API",
        shortName = "Custom",
        defaultEndpoint = "https://api.example.com/v1",
        defaultModel = "gpt-4o-mini",
        modelPresets = emptyList(),
        keyHint = "Paste bearer API key"
    )
}

data class AIConfig(
    val providerType: AIProviderType = AIProviderType.GEMINI,
    val endpoint: String = AIProviderType.GEMINI.defaultEndpoint,
    val model: String = AIProviderType.GEMINI.defaultModel,
    val configuredProviders: Set<AIProviderType> = emptySet(),
    val enableFallback: Boolean = true,
    val fallbackProviderType: AIProviderType? = null
) {
    val hasActiveKey: Boolean
        get() = providerType in configuredProviders
}

enum class ReviewRating(val quality: Int, val label: String) {
    AGAIN(1, "Again"),
    HARD(3, "Hard"),
    GOOD(4, "Good"),
    EASY(5, "Easy")
}
