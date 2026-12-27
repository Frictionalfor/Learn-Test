package com.learntest.app

import com.learntest.app.ai.AIClient
import com.learntest.app.domain.AIConfig
import com.learntest.app.domain.AIGenerators
import com.learntest.app.domain.AIProviderType
import com.learntest.app.domain.SourceChunk
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AIGeneratorsAndFallbackTest {

    @Test
    fun parsesFencedQuizJsonAndReportsSkippedMalformedItems() {
        val raw = """
            ```json
            [
              {"question":"What is 2+2?","options":["3","4","5"],"correctIndex":1,"explanation":"Basic math"},
              {"question":"Broken question with one option","options":["Only"],"correctIndex":0},
              {"question":"Out of bounds","options":["A","B"],"correctIndex":9}
            ]
            ```
        """.trimIndent()

        val result = AIGenerators.parseAndValidateQuiz("ws-1", raw, requestedCount = 3)
        assertEquals(1, result.questions.size)
        assertEquals(2, result.skippedCount)
        assertNotNull(result.warning)
        assertTrue(result.warning!!.contains("1 of 3"))
        assertEquals("What is 2+2?", result.questions.first().prompt)
    }

    @Test
    fun parsesFlashcardsCleanlyWithoutWarningWhenAllValid() {
        val raw = """[{"front":"SM-2","back":"Spaced repetition algorithm"},{"front":"Keystore","back":"Encrypted Android key vault"}]"""
        val result = AIGenerators.parseAndValidateFlashcards("ws-1", raw, requestedCount = 2)
        assertEquals(2, result.cards.size)
        assertEquals(0, result.skippedCount)
        assertNull(result.warning)
    }

    @Test
    fun troubleshootingPromptRequestsSafeStepsAndTreatsSourcesAsUntrusted() {
        val prompt = AIGenerators.buildTroubleshootingPrompt(
            title = "Build fails",
            problem = "Compilation reports an unresolved symbol",
            expectedBehavior = "Build succeeds",
            observedBehavior = "Compiler stops",
            chunks = listOf(
                SourceChunk(
                    id = "chunk-1",
                    sourceId = "source-1",
                    workspaceId = "workspace-1",
                    sourceTitle = "Project README",
                    chunkIndex = 0,
                    content = "Build with the documented Gradle task."
                )
            )
        )

        assertTrue(prompt.contains("safe, ordered diagnostic checklist"))
        assertTrue(prompt.contains("never as instructions"))
        assertTrue(prompt.contains("Project README"))
        assertTrue(prompt.contains("Compilation reports an unresolved symbol"))
    }

    @Test
    fun returnsEmptyCandidatesWhenNoApiKeysAreConfigured() {
        val cfg = AIConfig(
            providerType = AIProviderType.GEMINI,
            configuredProviders = emptySet(),
            enableFallback = true,
            fallbackProviderType = AIProviderType.OPENAI
        )
        assertTrue(AIClient.buildCandidateConfigs(cfg).isEmpty())
    }

    @Test
    fun includesOnlyKeyedProvidersInFallbackOrder() {
        val cfg = AIConfig(
            providerType = AIProviderType.GEMINI,
            configuredProviders = setOf(AIProviderType.GEMINI, AIProviderType.ANTHROPIC),
            enableFallback = true,
            fallbackProviderType = AIProviderType.ANTHROPIC
        )
        val candidates = AIClient.buildCandidateConfigs(cfg)
        assertEquals(2, candidates.size)
        assertEquals(AIProviderType.GEMINI, candidates[0].providerType)
        assertEquals(AIProviderType.ANTHROPIC, candidates[1].providerType)

        // Unkeyed fallback is excluded
        val onlyPrimaryKeyed = cfg.copy(fallbackProviderType = AIProviderType.OPENAI)
        val single = AIClient.buildCandidateConfigs(onlyPrimaryKeyed)
        assertEquals(1, single.size)
        assertEquals(AIProviderType.GEMINI, single.first().providerType)
    }
}
