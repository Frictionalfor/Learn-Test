package com.learntest.app.domain

import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Pure-Kotlin SM-2 spaced repetition scheduler, document chunker, keyword retriever,
 * and HTTPS / secret-redaction helpers. Zero Android dependencies.
 */
object StudyEngine {

    private const val DAY_MS = 24L * 60L * 60L * 1000L

    fun scheduleReview(card: Flashcard, rating: ReviewRating, nowMs: Long = System.currentTimeMillis()): Flashcard {
        val q = rating.quality
        var ef = card.easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
        ef = max(1.3, ef)

        val (nextReps, nextInterval) = if (q < 3) {
            0 to 1
        } else {
            val reps = card.repetitions + 1
            val interval = when {
                card.repetitions == 0 -> 1
                card.repetitions == 1 -> 6
                else -> max(1, (card.intervalDays * ef).roundToInt())
            }
            reps to interval
        }

        val bonusInterval = if (rating == ReviewRating.EASY && nextInterval >= 1) {
            max(nextInterval + 1, (nextInterval * 1.3).roundToInt())
        } else {
            nextInterval
        }

        return card.copy(
            intervalDays = bonusInterval,
            repetitions = nextReps,
            easeFactor = ef,
            nextReviewAt = nowMs + bonusInterval * DAY_MS
        )
    }

    fun chunkText(text: String, chunkSize: Int = 600, overlap: Int = 80): List<String> {
        val cleaned = text.replace("\r\n", "\n").trim()
        if (cleaned.isEmpty()) return emptyList()
        if (cleaned.length <= chunkSize) return listOf(cleaned)

        val chunks = mutableListOf<String>()
        var start = 0
        while (start < cleaned.length) {
            val end = minOf(cleaned.length, start + chunkSize)
            chunks.add(cleaned.substring(start, end).trim())
            if (end >= cleaned.length) break
            start = max(start + 1, end - overlap)
        }
        return chunks.filter { it.isNotEmpty() }
    }

    fun rankChunks(query: String, chunks: List<SourceChunk>, limit: Int = 4): List<SourceChunk> {
        val terms = tokenize(query)
        if (terms.isEmpty()) return chunks.take(limit)

        return chunks
            .map { chunk ->
                val haystack = chunk.content.lowercase()
                val title = chunk.sourceTitle.lowercase()
                var score = 0
                for (term in terms) {
                    if (title.contains(term)) score += 3
                    var idx = haystack.indexOf(term)
                    while (idx >= 0) {
                        score += 2
                        idx = haystack.indexOf(term, idx + term.length)
                    }
                }
                chunk to score
            }
            .filter { it.second > 0 }
            .sortedByDescending { it.second }
            .take(limit)
            .map { it.first }
    }

    fun isSecureHttpsEndpoint(rawUrl: String): Boolean {
        val normalized = rawUrl.trim().lowercase()
        return normalized.startsWith("https://") && normalized.length > "https://".length + 3
    }

    fun sanitizeError(raw: String): String {
        return raw
            .replace(Regex("""Bearer\s+[A-Za-z0-9._\-]+""", RegexOption.IGNORE_CASE), "Bearer [REDACTED]")
            .replace(Regex("""(sk-ant-[A-Za-z0-9_\-]{8,}|sk-[A-Za-z0-9_\-]{12,}|AIza[0-9A-Za-z_\-]{12,}|AQ\.[A-Za-z0-9._\-]{12,})"""), "[REDACTED]")
            .replace(Regex("""key=[A-Za-z0-9._\-]+""", RegexOption.IGNORE_CASE), "key=[REDACTED]")
    }

    private val stopWords = setOf(
        "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
        "have", "has", "had", "what", "when", "where", "which", "who", "how", "why",
        "can", "could", "will", "would", "about", "into", "your", "our", "you", "they"
    )

    private fun tokenize(text: String): Set<String> {
        return text.lowercase()
            .split(Regex("[^a-z0-9]+"))
            .filter { it.length >= 2 && it !in stopWords }
            .toSet()
    }
}
