package com.learntest.app

import com.learntest.app.data.NoteExporter
import com.learntest.app.data.SyncPayload
import com.learntest.app.data.SyncProtocol
import com.learntest.app.domain.Flashcard
import com.learntest.app.domain.QuizAttempt
import com.learntest.app.domain.StudyNote
import com.learntest.app.domain.StudySession
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.util.Base64
import java.util.zip.ZipInputStream

class SyncAndExportTest {

    private val sampleNotes = listOf(
        StudyNote(
            id = "n1",
            workspaceId = "w1",
            title = "Microkernels",
            content = "# Design\n- **Isolated** drivers\n> Safety first\n```\nipc_call()\n```",
            updatedAt = 1766836800000L
        )
    )

    @Test
    fun txtExportContainsFormattedNoteContent() {
        val text = String(NoteExporter.exportToTxt("OS Notes", sampleNotes), Charsets.UTF_8)
        assertTrue(text.contains("OS NOTES"))
        assertTrue(text.contains("Microkernels"))
        assertTrue(text.contains("Isolated drivers"))
        assertTrue(text.contains("ipc_call()"))
    }

    @Test
    fun docxExportProducesValidOoxmlZipArchive() {
        val bytes = NoteExporter.exportToDocx("OS Notes", sampleNotes)
        val entries = mutableMapOf<String, String>()
        ZipInputStream(ByteArrayInputStream(bytes)).use { zis ->
            var entry = zis.nextEntry
            while (entry != null) {
                entries[entry.name] = String(zis.readBytes(), Charsets.UTF_8)
                entry = zis.nextEntry
            }
        }
        assertTrue(entries.containsKey("[Content_Types].xml"))
        assertTrue(entries.containsKey("word/document.xml"))
        assertTrue(entries["word/document.xml"]!!.contains("Microkernels"))
        assertTrue(entries["word/document.xml"]!!.contains("ipc_call()"))
    }

    @Test
    fun syncProtocolParsesUriEncryptsAndRejectsWrongOtp() {
        val secretB64 = Base64.getUrlEncoder().withoutPadding().encodeToString(ByteArray(32) { it.toByte() })
        val uri = "learntest-sync://pair?v=1&id=dev-1&name=Laptop&host=192.168.1.10&port=43197&secret=$secretB64"
        val parsed = SyncProtocol.parsePairingUri(uri)
        assertEquals("dev-1", parsed.deviceId)
        assertEquals("192.168.1.10", parsed.host)
        assertEquals(43197, parsed.port)

        val goodKey = SyncProtocol.deriveKey(parsed.secretB64, "123456")
        val badKey = SyncProtocol.deriveKey(parsed.secretB64, "654321")

        val payload = SyncPayload(
            deviceId = "dev-2",
            deviceName = "Pixel",
            workspaceName = "OS",
            notes = sampleNotes,
            flashcards = listOf(Flashcard("c1", "w1", "IPC?", "Inter-Process Communication", 2, 1, 2.5, 1000L)),
            studySessions = listOf(StudySession("s1", "w1", "pomodoro", 25, 2000L)),
            quizAttempts = listOf(QuizAttempt("q1", "w1", 9, 10, 3000L))
        )

        val env = SyncProtocol.encryptEnvelope(
            type = "sync_push",
            senderId = "dev-2",
            key = goodKey,
            body = JSONObject().put("payload", SyncProtocol.payloadToJson(payload))
        )

        // Valid OTP decrypts cleanly
        val decrypted = SyncProtocol.decryptEnvelope(env, goodKey)
        val roundTripped = SyncProtocol.payloadFromJson(decrypted.getJSONObject("payload"), "w-target")
        assertEquals(1, roundTripped.notes.size)
        assertEquals("Microkernels", roundTripped.notes.first().title)
        assertEquals(1, roundTripped.flashcards.size)
        assertEquals(1, roundTripped.studySessions.size)
        assertEquals(1, roundTripped.quizAttempts.size)

        // Wrong OTP MUST throw SecurityException
        var rejected = false
        try {
            SyncProtocol.decryptEnvelope(env, badKey)
        } catch (_: SecurityException) {
            rejected = true
        }
        assertTrue("Wrong OTP must be rejected", rejected)
    }

    @Test
    fun parsePairingUriRejectsNonLearnTestQrPayloads() {
        val badInputs = listOf(
            "https://example.com/qr",
            "learntest-sync://pair",
            "learntest-sync://pair?v=1&id=only-id",
            ""
        )
        for (raw in badInputs) {
            var threw = false
            try {
                SyncProtocol.parsePairingUri(raw)
            } catch (_: IllegalArgumentException) {
                threw = true
            }
            assertTrue("Expected rejection for: $raw", threw)
        }
    }
}
