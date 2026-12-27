package com.learntest.app

import com.learntest.app.domain.Flashcard
import com.learntest.app.domain.ReviewRating
import com.learntest.app.domain.SourceChunk
import com.learntest.app.domain.StudyEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class Sm2AndSearchTest {

    @Test
    fun sm2SchedulesProgressiveIntervalsAndResetsOnAgain() {
        val base = Flashcard(id = "c1", workspaceId = "w1", front = "Q", back = "A")
        val firstGood = StudyEngine.scheduleReview(base, ReviewRating.GOOD, nowMs = 0L)
        assertEquals(1, firstGood.intervalDays)
        assertEquals(1, firstGood.repetitions)

        val secondGood = StudyEngine.scheduleReview(firstGood, ReviewRating.GOOD, nowMs = 0L)
        assertEquals(6, secondGood.intervalDays)
        assertEquals(2, secondGood.repetitions)

        val again = StudyEngine.scheduleReview(secondGood, ReviewRating.AGAIN, nowMs = 0L)
        assertEquals(0, again.repetitions)
        assertEquals(1, again.intervalDays)
    }

    @Test
    fun chunkerRespectsSizeAndOverlap() {
        val longText = "alpha ".repeat(250)
        val chunks = StudyEngine.chunkText(longText, chunkSize = 400, overlap = 50)
        assertTrue("Expected multiple chunks", chunks.size >= 4)
        assertTrue(chunks.all { it.isNotBlank() && it.length <= 400 })
    }

    @Test
    fun rankChunksPrioritizesRelevantTerms() {
        val chunks = listOf(
            SourceChunk("1", "s1", "w1", "biology.md", 0, "Photosynthesis converts sunlight into chemical energy."),
            SourceChunk("2", "s2", "w1", "history.md", 0, "The Renaissance began in Italy in the fourteenth century.")
        )
        val ranked = StudyEngine.rankChunks("sunlight photosynthesis", chunks)
        assertEquals("biology.md", ranked.first().sourceTitle)
    }

    @Test
    fun httpsEndpointGuardRejectsCleartextHttp() {
        assertTrue(StudyEngine.isSecureHttpsEndpoint("https://generativelanguage.googleapis.com"))
        assertTrue(StudyEngine.isSecureHttpsEndpoint("https://api.openai.com/v1"))
        assertTrue(StudyEngine.isSecureHttpsEndpoint("https://api.anthropic.com/v1"))
        assertFalse(StudyEngine.isSecureHttpsEndpoint("http://127.0.0.1:11434"))
        assertFalse(StudyEngine.isSecureHttpsEndpoint("http://api.openai.com/v1"))
        assertFalse(StudyEngine.isSecureHttpsEndpoint("ftp://example.com"))
    }

    @Test
    fun sanitizeErrorRedactsProviderTokens() {
        val fakeOpenAi = "sk-" + "test".repeat(6)
        val fakeAnthropic = "sk-ant-" + "demo".repeat(4)
        val fakeGoogle = "AIza" + "Sy01234567890123456789"
        val leaked = "HTTP 401 Authorization: Bearer $fakeOpenAi anthropic=$fakeAnthropic key=$fakeGoogle"
        val clean = StudyEngine.sanitizeError(leaked)
        assertFalse(clean.contains("sk-"))
        assertFalse(clean.contains("AIza"))
        assertTrue(clean.contains("[REDACTED]"))
    }
}
