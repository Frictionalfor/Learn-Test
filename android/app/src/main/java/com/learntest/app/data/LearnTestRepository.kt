package com.learntest.app.data

import android.content.ContentValues
import com.learntest.app.domain.AnalyticsSummary
import com.learntest.app.domain.ChatCitation
import com.learntest.app.domain.ChatMessage
import com.learntest.app.domain.Flashcard
import com.learntest.app.domain.GlobalSearchHit
import com.learntest.app.domain.QuizAttempt
import com.learntest.app.domain.QuizQuestion
import com.learntest.app.domain.ReviewRating
import com.learntest.app.domain.SearchHitType
import com.learntest.app.domain.SourceChunk
import com.learntest.app.domain.StudyEngine
import com.learntest.app.domain.StudyNote
import com.learntest.app.domain.StudySession
import com.learntest.app.domain.StudySource
import com.learntest.app.domain.TroubleshootingCase
import com.learntest.app.domain.Workspace
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

class LearnTestRepository(private val database: LearnTestDatabase) {

    fun ensureDefaultWorkspace(): Workspace {
        val existing = listWorkspaces()
        if (existing.isNotEmpty()) return existing.first()

        val ws = createWorkspace("General Study", "Your local-first study workspace")
        addFlashcard(
            ws.id,
            "Where are your AI API keys stored on Android?",
            "Encrypted locally using Android Keystore (AES-256-GCM). Keys are never exported in workspace backups or logged."
        )
        addQuizQuestion(
            ws.id,
            "Which spaced-repetition algorithm schedules flashcard reviews in Learn&Test?",
            listOf("FIFO Queue", "SM-2", "Random Shuffle", "Least Recently Edited"),
            1,
            "SM-2 adjusts ease factor and review intervals based on Again / Hard / Good / Easy ratings."
        )
        addNote(
            ws.id,
            "Welcome to Learn & Test",
            "## Quick start\n- Import **PDF, DOCX, MD, or TXT** files in **Sources**.\n- Review flashcards, take quizzes, or summarize your reading in **Study**.\n- Add a **Gemini, OpenAI, Claude, or OpenRouter** API key to ask questions in **Chat**.\n- Run focus sessions, check progress, and export JSON backups in **Tools**."
        )
        return ws
    }

    fun listWorkspaces(): List<Workspace> {
        val out = mutableListOf<Workspace>()
        database.readableDatabase.rawQuery(
            "SELECT id, name, description, created_at FROM workspaces ORDER BY created_at DESC",
            null
        ).use { c ->
            while (c.moveToNext()) {
                out.add(Workspace(c.getString(0), c.getString(1), c.getString(2), c.getLong(3)))
            }
        }
        return out
    }

    fun createWorkspace(name: String, description: String = ""): Workspace {
        val ws = Workspace(UUID.randomUUID().toString(), name.trim(), description.trim(), System.currentTimeMillis())
        val values = ContentValues().apply {
            put("id", ws.id)
            put("name", ws.name)
            put("description", ws.description)
            put("created_at", ws.createdAt)
        }
        database.writableDatabase.insertOrThrow("workspaces", null, values)
        return ws
    }

    fun deleteWorkspace(id: String) {
        val db = database.writableDatabase
        db.beginTransaction()
        try {
            if (database.isFts5Available) {
                db.delete("chunks_fts", "workspace_id = ?", arrayOf(id))
            }
            db.delete("workspaces", "id = ?", arrayOf(id))
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun listSources(workspaceId: String): List<StudySource> {
        val out = mutableListOf<StudySource>()
        database.readableDatabase.rawQuery(
            "SELECT id, workspace_id, title, file_type, content, chunk_count, created_at FROM sources WHERE workspace_id = ? ORDER BY created_at DESC",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                out.add(
                    StudySource(c.getString(0), c.getString(1), c.getString(2), c.getString(3), c.getString(4), c.getInt(5), c.getLong(6))
                )
            }
        }
        return out
    }

    fun addSource(workspaceId: String, title: String, fileType: String, content: String): StudySource {
        val chunks = StudyEngine.chunkText(content)
        val source = StudySource(
            id = UUID.randomUUID().toString(),
            workspaceId = workspaceId,
            title = title.trim().ifEmpty { "Untitled Source" },
            fileType = fileType.lowercase().ifEmpty { "txt" },
            content = content,
            chunkCount = chunks.size,
            createdAt = System.currentTimeMillis()
        )
        val db = database.writableDatabase
        db.beginTransaction()
        try {
            val sourceVals = ContentValues().apply {
                put("id", source.id)
                put("workspace_id", source.workspaceId)
                put("title", source.title)
                put("file_type", source.fileType)
                put("content", source.content)
                put("chunk_count", source.chunkCount)
                put("created_at", source.createdAt)
            }
            db.insertOrThrow("sources", null, sourceVals)

            chunks.forEachIndexed { idx, body ->
                val chunkId = UUID.randomUUID().toString()
                val chunkVals = ContentValues().apply {
                    put("id", chunkId)
                    put("source_id", source.id)
                    put("workspace_id", source.workspaceId)
                    put("source_title", source.title)
                    put("chunk_index", idx)
                    put("content", body)
                }
                db.insertOrThrow("chunks", null, chunkVals)

                if (database.isFts5Available) {
                    val ftsVals = ContentValues().apply {
                        put("chunk_id", chunkId)
                        put("workspace_id", source.workspaceId)
                        put("source_id", source.id)
                        put("source_title", source.title)
                        put("content", body)
                    }
                    db.insert("chunks_fts", null, ftsVals)
                }
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
        return source
    }

    fun deleteSource(id: String) {
        val db = database.writableDatabase
        db.beginTransaction()
        try {
            if (database.isFts5Available) {
                db.delete("chunks_fts", "source_id = ?", arrayOf(id))
            }
            db.delete("sources", "id = ?", arrayOf(id))
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    fun searchChunks(workspaceId: String, query: String, limit: Int = 5): List<SourceChunk> {
        val trimmed = query.trim()
        if (trimmed.isNotEmpty() && database.isFts5Available) {
            val ftsQuery = buildFtsMatchQuery(trimmed)
            if (ftsQuery.isNotEmpty()) {
                val ftsResults = runCatching {
                    val out = mutableListOf<SourceChunk>()
                    database.readableDatabase.rawQuery(
                        """
                        SELECT c.id, c.source_id, c.workspace_id, c.source_title, c.chunk_index, c.content
                        FROM chunks_fts f
                        JOIN chunks c ON c.id = f.chunk_id
                        WHERE f.workspace_id = ? AND chunks_fts MATCH ?
                        ORDER BY bm25(chunks_fts)
                        LIMIT ?
                        """.trimIndent(),
                        arrayOf(workspaceId, ftsQuery, limit.toString())
                    ).use { cur ->
                        while (cur.moveToNext()) {
                            out.add(
                                SourceChunk(
                                    cur.getString(0), cur.getString(1), cur.getString(2),
                                    cur.getString(3), cur.getInt(4), cur.getString(5)
                                )
                            )
                        }
                    }
                    out
                }.getOrDefault(emptyList())
                if (ftsResults.isNotEmpty()) return ftsResults
            }
        }

        // Deterministic Kotlin keyword fallback (also handles empty query for synthesis context)
        val all = mutableListOf<SourceChunk>()
        database.readableDatabase.rawQuery(
            "SELECT id, source_id, workspace_id, source_title, chunk_index, content FROM chunks WHERE workspace_id = ?",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                all.add(SourceChunk(c.getString(0), c.getString(1), c.getString(2), c.getString(3), c.getInt(4), c.getString(5)))
            }
        }
        return StudyEngine.rankChunks(query, all, limit)
    }

    private fun buildFtsMatchQuery(raw: String): String {
        val tokens = raw.lowercase()
            .split(Regex("[^a-z0-9]+"))
            .filter { it.length >= 2 }
            .distinct()
            .take(8)
        return tokens.joinToString(" OR ") { "\"$it\"*" }
    }

    fun globalSearch(workspaceId: String, query: String): List<GlobalSearchHit> {
        val q = query.trim().lowercase()
        if (q.isEmpty()) return emptyList()
        val hits = mutableListOf<GlobalSearchHit>()

        searchChunks(workspaceId, query, 6).forEach { ch ->
            hits.add(GlobalSearchHit("ch:${ch.id}", SearchHitType.SOURCE, "${ch.sourceTitle} #${ch.chunkIndex + 1}", ch.content.take(140)))
        }
        listNotes(workspaceId)
            .filter { it.title.lowercase().contains(q) || it.content.lowercase().contains(q) }
            .take(6)
            .forEach { n ->
                hits.add(GlobalSearchHit("n:${n.id}", SearchHitType.NOTE, n.title, n.content.take(140)))
            }
        listFlashcards(workspaceId)
            .filter { it.front.lowercase().contains(q) || it.back.lowercase().contains(q) }
            .take(6)
            .forEach { c ->
                hits.add(GlobalSearchHit("fc:${c.id}", SearchHitType.FLASHCARD, c.front, c.back.take(140)))
            }
        listQuizQuestions(workspaceId)
            .filter { it.prompt.lowercase().contains(q) || it.explanation.lowercase().contains(q) }
            .take(6)
            .forEach { quiz ->
                hits.add(GlobalSearchHit("q:${quiz.id}", SearchHitType.QUIZ, quiz.prompt, quiz.explanation.ifBlank { quiz.options.joinToString(" · ") }.take(140)))
            }
        return hits
    }

    fun listNotes(workspaceId: String): List<StudyNote> {
        val out = mutableListOf<StudyNote>()
        database.readableDatabase.rawQuery(
            "SELECT id, workspace_id, title, content, updated_at FROM notes WHERE workspace_id = ? ORDER BY updated_at DESC",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                out.add(StudyNote(c.getString(0), c.getString(1), c.getString(2), c.getString(3), c.getLong(4)))
            }
        }
        return out
    }

    fun addNote(workspaceId: String, title: String, content: String): StudyNote {
        val note = StudyNote(UUID.randomUUID().toString(), workspaceId, title.trim().ifEmpty { "Untitled Note" }, content, System.currentTimeMillis())
        val vals = ContentValues().apply {
            put("id", note.id)
            put("workspace_id", note.workspaceId)
            put("title", note.title)
            put("content", note.content)
            put("updated_at", note.updatedAt)
        }
        database.writableDatabase.insertOrThrow("notes", null, vals)
        return note
    }

    fun updateNote(id: String, title: String, content: String) {
        val vals = ContentValues().apply {
            put("title", title.trim().ifEmpty { "Untitled Note" })
            put("content", content)
            put("updated_at", System.currentTimeMillis())
        }
        database.writableDatabase.update("notes", vals, "id = ?", arrayOf(id))
    }

    fun deleteNote(id: String) {
        database.writableDatabase.delete("notes", "id = ?", arrayOf(id))
    }

    fun listFlashcards(workspaceId: String): List<Flashcard> {
        val out = mutableListOf<Flashcard>()
        database.readableDatabase.rawQuery(
            "SELECT id, workspace_id, front, back, interval_days, repetitions, ease_factor, next_review_at FROM flashcards WHERE workspace_id = ? ORDER BY next_review_at ASC",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                out.add(
                    Flashcard(
                        c.getString(0), c.getString(1), c.getString(2), c.getString(3),
                        c.getInt(4), c.getInt(5), c.getDouble(6), c.getLong(7)
                    )
                )
            }
        }
        return out
    }

    fun addFlashcard(workspaceId: String, front: String, back: String): Flashcard {
        val card = Flashcard(UUID.randomUUID().toString(), workspaceId, front.trim(), back.trim())
        insertFlashcard(card)
        return card
    }

    fun insertFlashcard(card: Flashcard) {
        val vals = ContentValues().apply {
            put("id", card.id)
            put("workspace_id", card.workspaceId)
            put("front", card.front)
            put("back", card.back)
            put("interval_days", card.intervalDays)
            put("repetitions", card.repetitions)
            put("ease_factor", card.easeFactor)
            put("next_review_at", card.nextReviewAt)
        }
        database.writableDatabase.insertOrThrow("flashcards", null, vals)
    }

    fun reviewFlashcard(card: Flashcard, rating: ReviewRating): Flashcard {
        val updated = StudyEngine.scheduleReview(card, rating)
        val vals = ContentValues().apply {
            put("interval_days", updated.intervalDays)
            put("repetitions", updated.repetitions)
            put("ease_factor", updated.easeFactor)
            put("next_review_at", updated.nextReviewAt)
        }
        database.writableDatabase.update("flashcards", vals, "id = ?", arrayOf(card.id))
        recordStudySession(card.workspaceId, "review", 1)
        return updated
    }

    fun deleteFlashcard(id: String) {
        database.writableDatabase.delete("flashcards", "id = ?", arrayOf(id))
    }

    fun listQuizQuestions(workspaceId: String): List<QuizQuestion> {
        val out = mutableListOf<QuizQuestion>()
        database.readableDatabase.rawQuery(
            "SELECT id, workspace_id, prompt, options_json, correct_index, explanation FROM quiz_questions WHERE workspace_id = ?",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                val arr = JSONArray(c.getString(3))
                val opts = List(arr.length()) { idx -> arr.getString(idx) }
                out.add(QuizQuestion(c.getString(0), c.getString(1), c.getString(2), opts, c.getInt(4), c.getString(5)))
            }
        }
        return out
    }

    fun addQuizQuestion(
        workspaceId: String,
        prompt: String,
        options: List<String>,
        correctIndex: Int,
        explanation: String = ""
    ): QuizQuestion {
        val q = QuizQuestion(
            UUID.randomUUID().toString(),
            workspaceId,
            prompt.trim(),
            options.map { it.trim() },
            correctIndex.coerceIn(0, (options.size - 1).coerceAtLeast(0)),
            explanation.trim()
        )
        insertQuizQuestion(q)
        return q
    }

    fun insertQuizQuestion(q: QuizQuestion) {
        val vals = ContentValues().apply {
            put("id", q.id)
            put("workspace_id", q.workspaceId)
            put("prompt", q.prompt)
            put("options_json", JSONArray(q.options).toString())
            put("correct_index", q.correctIndex)
            put("explanation", q.explanation)
        }
        database.writableDatabase.insertOrThrow("quiz_questions", null, vals)
    }

    fun deleteQuizQuestion(id: String) {
        database.writableDatabase.delete("quiz_questions", "id = ?", arrayOf(id))
    }

    fun recordQuizAttempt(workspaceId: String, score: Int, total: Int): QuizAttempt {
        val attempt = QuizAttempt(UUID.randomUUID().toString(), workspaceId, score, total, System.currentTimeMillis())
        val vals = ContentValues().apply {
            put("id", attempt.id)
            put("workspace_id", attempt.workspaceId)
            put("score", attempt.score)
            put("total", attempt.total)
            put("completed_at", attempt.completedAt)
        }
        database.writableDatabase.insertOrThrow("quiz_attempts", null, vals)
        recordStudySession(workspaceId, "quiz", 5)
        return attempt
    }

    fun listQuizAttempts(workspaceId: String): List<QuizAttempt> {
        val out = mutableListOf<QuizAttempt>()
        database.readableDatabase.rawQuery(
            "SELECT id, workspace_id, score, total, completed_at FROM quiz_attempts WHERE workspace_id = ? ORDER BY completed_at DESC LIMIT 20",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                out.add(QuizAttempt(c.getString(0), c.getString(1), c.getInt(2), c.getInt(3), c.getLong(4)))
            }
        }
        return out
    }

    fun recordStudySession(workspaceId: String, kind: String, durationMinutes: Int): StudySession {
        val s = StudySession(UUID.randomUUID().toString(), workspaceId, kind, durationMinutes, System.currentTimeMillis())
        val vals = ContentValues().apply {
            put("id", s.id)
            put("workspace_id", s.workspaceId)
            put("kind", s.kind)
            put("duration_minutes", s.durationMinutes)
            put("completed_at", s.completedAt)
        }
        database.writableDatabase.insertOrThrow("study_sessions", null, vals)
        return s
    }

    fun computeAnalytics(workspaceId: String): AnalyticsSummary {
        val sources = listSources(workspaceId)
        val notes = listNotes(workspaceId)
        val cards = listFlashcards(workspaceId)
        val questions = listQuizQuestions(workspaceId)
        val attempts = listQuizAttempts(workspaceId)
        val now = System.currentTimeMillis()
        val avgPct = if (attempts.isEmpty()) 0 else {
            attempts.map { if (it.total > 0) (it.score * 100.0 / it.total) else 0.0 }.average().toInt()
        }
        var totalReviews = 0
        var focusMinutes = 0
        database.readableDatabase.rawQuery(
            "SELECT kind, duration_minutes FROM study_sessions WHERE workspace_id = ?",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                when (c.getString(0)) {
                    "review" -> totalReviews++
                    "pomodoro" -> focusMinutes += c.getInt(1)
                }
            }
        }
        return AnalyticsSummary(
            sourceCount = sources.size,
            chunkCount = sources.sumOf { it.chunkCount },
            noteCount = notes.size,
            flashcardCount = cards.size,
            cardsDueCount = cards.count { it.nextReviewAt <= now },
            totalReviews = totalReviews,
            quizQuestionCount = questions.size,
            quizAttemptCount = attempts.size,
            averageQuizPercent = avgPct,
            focusMinutes = focusMinutes,
            ftsEnabled = database.isFts5Available
        )
    }

    fun listChatMessages(workspaceId: String): List<ChatMessage> {
        val out = mutableListOf<ChatMessage>()
        database.readableDatabase.rawQuery(
            "SELECT id, workspace_id, role, content, model_label, citations_json, created_at FROM chat_messages WHERE workspace_id = ? ORDER BY created_at ASC",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                val citArr = JSONArray(c.getString(5))
                val citations = List(citArr.length()) { idx ->
                    val o = citArr.getJSONObject(idx)
                    ChatCitation(o.optString("sourceTitle"), o.optInt("chunkIndex"), o.optString("excerpt"))
                }
                out.add(
                    ChatMessage(c.getString(0), c.getString(1), c.getString(2), c.getString(3), c.getString(4), citations, c.getLong(6))
                )
            }
        }
        return out
    }

    fun addChatMessage(
        workspaceId: String,
        role: String,
        content: String,
        modelLabel: String = "",
        citations: List<ChatCitation> = emptyList()
    ): ChatMessage {
        val msg = ChatMessage(UUID.randomUUID().toString(), workspaceId, role, content, modelLabel, citations, System.currentTimeMillis())
        val citArr = JSONArray()
        citations.forEach { cit ->
            citArr.put(JSONObject().apply {
                put("sourceTitle", cit.sourceTitle)
                put("chunkIndex", cit.chunkIndex)
                put("excerpt", cit.excerpt)
            })
        }
        val vals = ContentValues().apply {
            put("id", msg.id)
            put("workspace_id", msg.workspaceId)
            put("role", msg.role)
            put("content", msg.content)
            put("model_label", msg.modelLabel)
            put("citations_json", citArr.toString())
            put("created_at", msg.createdAt)
        }
        database.writableDatabase.insertOrThrow("chat_messages", null, vals)
        return msg
    }

    fun clearChat(workspaceId: String) {
        database.writableDatabase.delete("chat_messages", "workspace_id = ?", arrayOf(workspaceId))
    }

    fun listTroubleshootingCases(workspaceId: String): List<TroubleshootingCase> {
        val out = mutableListOf<TroubleshootingCase>()
        database.readableDatabase.rawQuery(
            """
            SELECT id, workspace_id, title, problem, expected_behavior, observed_behavior,
                   analysis, model_label, citations_json, status, outcome, created_at, updated_at
            FROM troubleshooting_cases
            WHERE workspace_id = ?
            ORDER BY updated_at DESC
            """.trimIndent(),
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                out.add(troubleshootingCaseFromCursor(c))
            }
        }
        return out
    }

    fun getTroubleshootingCase(caseId: String): TroubleshootingCase? {
        database.readableDatabase.rawQuery(
            """
            SELECT id, workspace_id, title, problem, expected_behavior, observed_behavior,
                   analysis, model_label, citations_json, status, outcome, created_at, updated_at
            FROM troubleshooting_cases WHERE id = ?
            """.trimIndent(),
            arrayOf(caseId)
        ).use { c ->
            return if (c.moveToFirst()) troubleshootingCaseFromCursor(c) else null
        }
    }

    fun createTroubleshootingCase(
        workspaceId: String,
        title: String,
        problem: String,
        expectedBehavior: String,
        observedBehavior: String
    ): TroubleshootingCase {
        require(title.trim().isNotEmpty() && title.length <= 160) { "Enter a title up to 160 characters." }
        require(problem.trim().isNotEmpty() && problem.length <= 8000) { "Enter a problem description up to 8000 characters." }
        require(expectedBehavior.length <= 4000 && observedBehavior.length <= 4000) {
            "Expected and observed behavior must be 4000 characters or fewer."
        }
        val now = System.currentTimeMillis()
        val record = TroubleshootingCase(
            id = UUID.randomUUID().toString(),
            workspaceId = workspaceId,
            title = title.trim(),
            problem = problem.trim(),
            expectedBehavior = expectedBehavior.trim(),
            observedBehavior = observedBehavior.trim(),
            analysis = "",
            modelLabel = "",
            citations = emptyList(),
            status = "open",
            outcome = "",
            createdAt = now,
            updatedAt = now
        )
        val values = ContentValues().apply {
            put("id", record.id)
            put("workspace_id", record.workspaceId)
            put("title", record.title)
            put("problem", record.problem)
            put("expected_behavior", record.expectedBehavior)
            put("observed_behavior", record.observedBehavior)
            put("analysis", record.analysis)
            put("model_label", record.modelLabel)
            put("citations_json", "[]")
            put("status", record.status)
            put("outcome", record.outcome)
            put("created_at", record.createdAt)
            put("updated_at", record.updatedAt)
        }
        database.writableDatabase.insertOrThrow("troubleshooting_cases", null, values)
        return record
    }

    fun updateTroubleshootingAnalysis(
        caseId: String,
        analysis: String,
        modelLabel: String,
        citations: List<ChatCitation>
    ) {
        val citationsJson = JSONArray().apply {
            citations.forEach { citation ->
                put(JSONObject().apply {
                    put("sourceTitle", citation.sourceTitle)
                    put("chunkIndex", citation.chunkIndex)
                    put("excerpt", citation.excerpt)
                })
            }
        }
        val values = ContentValues().apply {
            put("analysis", analysis)
            put("model_label", modelLabel)
            put("citations_json", citationsJson.toString())
            put("updated_at", System.currentTimeMillis())
        }
        database.writableDatabase.update(
            "troubleshooting_cases",
            values,
            "id = ?",
            arrayOf(caseId)
        )
    }

    fun updateTroubleshootingProgress(caseId: String, status: String, outcome: String) {
        require(status == "open" || status == "resolved") { "Invalid troubleshooting status." }
        require(outcome.length <= 4000) { "Outcome must be 4000 characters or fewer." }
        val values = ContentValues().apply {
            put("status", status)
            put("outcome", outcome)
            put("updated_at", System.currentTimeMillis())
        }
        database.writableDatabase.update(
            "troubleshooting_cases",
            values,
            "id = ?",
            arrayOf(caseId)
        )
    }

    fun deleteTroubleshootingCase(caseId: String) {
        database.writableDatabase.delete("troubleshooting_cases", "id = ?", arrayOf(caseId))
    }

    private fun troubleshootingCaseFromCursor(c: android.database.Cursor): TroubleshootingCase {
        val citationsArray = JSONArray(c.getString(8))
        val citations = List(citationsArray.length()) { index ->
            val item = citationsArray.getJSONObject(index)
            ChatCitation(
                sourceTitle = item.optString("sourceTitle"),
                chunkIndex = item.optInt("chunkIndex"),
                excerpt = item.optString("excerpt")
            )
        }
        return TroubleshootingCase(
            id = c.getString(0),
            workspaceId = c.getString(1),
            title = c.getString(2),
            problem = c.getString(3),
            expectedBehavior = c.getString(4),
            observedBehavior = c.getString(5),
            analysis = c.getString(6),
            modelLabel = c.getString(7),
            citations = citations,
            status = c.getString(9),
            outcome = c.getString(10),
            createdAt = c.getLong(11),
            updatedAt = c.getLong(12)
        )
    }

    /**
     * Exports active workspace data as portable JSON without any API keys or secrets.
     */
    fun exportWorkspaceJson(workspace: Workspace): String {
        val root = JSONObject()
        root.put("format", "learntest-workspace-backup-v1")
        root.put("exportedAt", System.currentTimeMillis())
        root.put("workspace", JSONObject().apply {
            put("id", workspace.id)
            put("name", workspace.name)
            put("description", workspace.description)
            put("createdAt", workspace.createdAt)
        })
        root.put("sources", JSONArray().apply {
            listSources(workspace.id).forEach { s ->
                put(JSONObject().apply {
                    put("title", s.title)
                    put("fileType", s.fileType)
                    put("chunkCount", s.chunkCount)
                    put("content", s.content)
                })
            }
        })
        root.put("notes", JSONArray().apply {
            listNotes(workspace.id).forEach { n ->
                put(JSONObject().apply {
                    put("title", n.title)
                    put("content", n.content)
                    put("updatedAt", n.updatedAt)
                })
            }
        })
        root.put("flashcards", JSONArray().apply {
            listFlashcards(workspace.id).forEach { c ->
                put(JSONObject().apply {
                    put("front", c.front)
                    put("back", c.back)
                    put("intervalDays", c.intervalDays)
                    put("repetitions", c.repetitions)
                    put("easeFactor", c.easeFactor)
                })
            }
        })
        root.put("quizQuestions", JSONArray().apply {
            listQuizQuestions(workspace.id).forEach { q ->
                put(JSONObject().apply {
                    put("prompt", q.prompt)
                    put("options", JSONArray(q.options))
                    put("correctIndex", q.correctIndex)
                    put("explanation", q.explanation)
                })
            }
        })
        root.put("quizAttempts", JSONArray().apply {
            listQuizAttempts(workspace.id).forEach { a ->
                put(JSONObject().apply {
                    put("score", a.score)
                    put("total", a.total)
                    put("completedAt", a.completedAt)
                })
            }
        })
        return root.toString(2)
    }

    fun listStudySessions(workspaceId: String): List<StudySession> {
        val out = mutableListOf<StudySession>()
        database.readableDatabase.rawQuery(
            "SELECT id, workspace_id, kind, duration_minutes, completed_at FROM study_sessions WHERE workspace_id = ? ORDER BY completed_at DESC",
            arrayOf(workspaceId)
        ).use { c ->
            while (c.moveToNext()) {
                out.add(
                    StudySession(
                        id = c.getString(0),
                        workspaceId = c.getString(1),
                        kind = c.getString(2),
                        durationMinutes = c.getInt(3),
                        completedAt = c.getLong(4)
                    )
                )
            }
        }
        return out
    }

    fun buildSyncPayload(workspaceId: String, deviceId: String, deviceName: String): SyncPayload {
        val ws = listWorkspaces().find { it.id == workspaceId }
        return SyncPayload(
            deviceId = deviceId,
            deviceName = deviceName,
            workspaceName = ws?.name ?: "Workspace",
            notes = listNotes(workspaceId),
            flashcards = listFlashcards(workspaceId),
            studySessions = listStudySessions(workspaceId),
            quizAttempts = listQuizAttempts(workspaceId)
        )
    }

    fun applySyncPayload(workspaceId: String, payload: SyncPayload): SyncMergeSummary {
        var notesAdded = 0
        var notesUpdated = 0
        var cardsAdded = 0
        var cardsUpdated = 0
        var sessionsAdded = 0
        var attemptsAdded = 0

        val db = database.writableDatabase
        db.beginTransaction()
        try {
            // 1. Notes: Last-Write-Wins by updatedAt
            payload.notes.forEach { n ->
                if (n.id.isBlank()) return@forEach
                val existingUpdated = db.rawQuery(
                    "SELECT updated_at FROM notes WHERE id = ?",
                    arrayOf(n.id)
                ).use { c -> if (c.moveToFirst()) c.getLong(0) else null }

                if (existingUpdated == null) {
                    val cv = ContentValues().apply {
                        put("id", n.id)
                        put("workspace_id", workspaceId)
                        put("title", n.title.ifBlank { "Untitled Note" })
                        put("content", n.content)
                        put("updated_at", n.updatedAt)
                    }
                    db.insert("notes", null, cv)
                    notesAdded++
                } else if (n.updatedAt > existingUpdated) {
                    val cv = ContentValues().apply {
                        put("title", n.title.ifBlank { "Untitled Note" })
                        put("content", n.content)
                        put("updated_at", n.updatedAt)
                    }
                    db.update("notes", cv, "id = ?", arrayOf(n.id))
                    notesUpdated++
                }
            }

            // 2. Flashcards: Keep higher repetition progress
            payload.flashcards.forEach { f ->
                if (f.id.isBlank()) return@forEach
                val existing = db.rawQuery(
                    "SELECT repetitions, next_review_at FROM flashcards WHERE id = ?",
                    arrayOf(f.id)
                ).use { c -> if (c.moveToFirst()) c.getInt(0) to c.getLong(1) else null }

                if (existing == null) {
                    val cv = ContentValues().apply {
                        put("id", f.id)
                        put("workspace_id", workspaceId)
                        put("front", f.front)
                        put("back", f.back)
                        put("interval_days", f.intervalDays)
                        put("repetitions", f.repetitions)
                        put("ease_factor", f.easeFactor)
                        put("next_review_at", f.nextReviewAt)
                    }
                    db.insert("flashcards", null, cv)
                    cardsAdded++
                } else if (f.repetitions > existing.first ||
                    (f.repetitions == existing.first && f.nextReviewAt > existing.second)
                ) {
                    val cv = ContentValues().apply {
                        put("front", f.front)
                        put("back", f.back)
                        put("interval_days", f.intervalDays)
                        put("repetitions", f.repetitions)
                        put("ease_factor", f.easeFactor)
                        put("next_review_at", f.nextReviewAt)
                    }
                    db.update("flashcards", cv, "id = ?", arrayOf(f.id))
                    cardsUpdated++
                }
            }

            // 3. Study sessions: Idempotent union by id
            payload.studySessions.forEach { s ->
                if (s.id.isBlank()) return@forEach
                val cv = ContentValues().apply {
                    put("id", s.id)
                    put("workspace_id", workspaceId)
                    put("kind", s.kind.ifBlank { "study" })
                    put("duration_minutes", s.durationMinutes.coerceAtLeast(1))
                    put("completed_at", s.completedAt)
                }
                val rowId = db.insertWithOnConflict(
                    "study_sessions",
                    null,
                    cv,
                    android.database.sqlite.SQLiteDatabase.CONFLICT_IGNORE
                )
                if (rowId != -1L) sessionsAdded++
            }

            // 4. Quiz attempts: Idempotent union by id
            payload.quizAttempts.forEach { a ->
                if (a.id.isBlank()) return@forEach
                val cv = ContentValues().apply {
                    put("id", a.id)
                    put("workspace_id", workspaceId)
                    put("score", a.score.coerceAtLeast(0))
                    put("total", a.total.coerceAtLeast(1))
                    put("completed_at", a.completedAt)
                }
                val rowId = db.insertWithOnConflict(
                    "quiz_attempts",
                    null,
                    cv,
                    android.database.sqlite.SQLiteDatabase.CONFLICT_IGNORE
                )
                if (rowId != -1L) attemptsAdded++
            }

            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }

        return SyncMergeSummary(
            peerName = payload.deviceName,
            notesAdded = notesAdded,
            notesUpdated = notesUpdated,
            flashcardsAdded = cardsAdded,
            flashcardsUpdated = cardsUpdated,
            sessionsAdded = sessionsAdded,
            quizAttemptsAdded = attemptsAdded
        )
    }
}
