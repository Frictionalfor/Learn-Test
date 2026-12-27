package com.learntest.app.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.learntest.app.domain.Flashcard
import com.learntest.app.domain.QuizAttempt
import com.learntest.app.domain.StudyNote
import com.learntest.app.domain.StudySession
import org.json.JSONArray
import org.json.JSONObject
import java.io.DataInputStream
import java.io.DataOutputStream
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URLEncoder
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

enum class SyncMode(val wireValue: String, val label: String) {
    AUTO("auto", "Sync whenever"),
    ASK("ask", "Ask before syncing")
}

data class SyncPairingSession(
    val deviceId: String,
    val deviceName: String,
    val host: String,
    val port: Int,
    val otp: String,
    val pairingUri: String,
    val qrBitmap: Bitmap?,
    val expiresAtMs: Long,
    internal val secretB64: String
)

data class PairedDevice(
    val id: String,
    val name: String,
    val host: String,
    val port: Int,
    val pairedAtMs: Long,
    val lastSyncedAtMs: Long?
)

data class SyncPayload(
    val deviceId: String,
    val deviceName: String,
    val workspaceName: String,
    val notes: List<StudyNote>,
    val flashcards: List<Flashcard>,
    val studySessions: List<StudySession>,
    val quizAttempts: List<QuizAttempt>
)

data class SyncMergeSummary(
    val peerName: String,
    val notesAdded: Int,
    val notesUpdated: Int,
    val flashcardsAdded: Int,
    val flashcardsUpdated: Int,
    val sessionsAdded: Int,
    val quizAttemptsAdded: Int
)

data class PendingSyncRequest(
    val id: String,
    val peerId: String,
    val peerName: String,
    val noteCount: Int,
    val flashcardCount: Int,
    val sessionCount: Int,
    val quizAttemptCount: Int,
    val payload: SyncPayload
)

data class SyncPairResult(
    val peerName: String,
    val summary: SyncMergeSummary?,
    val queued: Boolean
)

/**
 * Pure crypto & wire-protocol helpers shared by Android runtime and JVM unit tests.
 */
object SyncProtocol {
    const val VERSION = 1
    const val MAX_FRAME_BYTES = 16 * 1024 * 1024
    const val MAX_CLOCK_SKEW_MS = 5 * 60 * 1000L

    data class ParsedUri(
        val deviceId: String,
        val deviceName: String,
        val host: String,
        val port: Int,
        val secretB64: String
    )

    fun deriveKey(secretB64: String, otp: String): ByteArray {
        val secret = Base64.getUrlDecoder().decode(secretB64)
        val md = MessageDigest.getInstance("SHA-256")
        md.update("learntest-sync-v1:".toByteArray(Charsets.UTF_8))
        md.update(secret)
        md.update(":".toByteArray(Charsets.UTF_8))
        md.update(otp.trim().toByteArray(Charsets.UTF_8))
        return md.digest()
    }

    fun parsePairingUri(raw: String): ParsedUri {
        val trimmed = raw.trim()
        require(trimmed.startsWith("learntest-sync://")) { "Invalid pairing URI protocol" }
        val queryStart = trimmed.indexOf('?')
        require(queryStart >= 0) { "Pairing URI missing parameters" }
        val params = trimmed.substring(queryStart + 1)
            .split('&')
            .mapNotNull { part ->
                val eq = part.indexOf('=')
                if (eq <= 0) null
                else java.net.URLDecoder.decode(part.substring(0, eq), "UTF-8") to
                    java.net.URLDecoder.decode(part.substring(eq + 1), "UTF-8")
            }
            .toMap()

        val v = params["v"]?.toIntOrNull() ?: 0
        val id = params["id"].orEmpty().trim()
        val name = params["name"].orEmpty().trim().ifEmpty { "Learn&Test Device" }
        val host = params["host"].orEmpty().trim()
        val port = params["port"]?.toIntOrNull() ?: 0
        val secret = params["secret"].orEmpty().trim()

        require(v == VERSION && id.isNotEmpty() && host.isNotEmpty() && secret.isNotEmpty()) {
            "Pairing URI is missing required fields"
        }
        require(port in 1..65535) { "Invalid pairing port" }
        return ParsedUri(id, name, host, port, secret)
    }

    fun encryptEnvelope(
        type: String,
        senderId: String,
        key: ByteArray,
        body: JSONObject
    ): JSONObject {
        val iv = ByteArray(12).also { SecureRandom().nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
        cipher.updateAAD("learntest-sync-v1:$senderId".toByteArray(Charsets.UTF_8))

        val payloadJson = JSONObject(body.toString()).apply {
            put("_ts", System.currentTimeMillis())
            put("_nonce", UUID.randomUUID().toString())
        }
        val encryptedWithTag = cipher.doFinal(payloadJson.toString().toByteArray(Charsets.UTF_8))
        val tagStart = encryptedWithTag.size - 16
        val ciphertext = encryptedWithTag.copyOfRange(0, tagStart)
        val tag = encryptedWithTag.copyOfRange(tagStart, encryptedWithTag.size)

        return JSONObject().apply {
            put("v", VERSION)
            put("type", type)
            put("senderId", senderId)
            put("iv", Base64.getEncoder().encodeToString(iv))
            put("tag", Base64.getEncoder().encodeToString(tag))
            put("ciphertext", Base64.getEncoder().encodeToString(ciphertext))
        }
    }

    fun decryptEnvelope(envelope: JSONObject, key: ByteArray): JSONObject {
        require(envelope.optInt("v") == VERSION) { "Invalid sync envelope version" }
        val senderId = envelope.optString("senderId")
        require(senderId.isNotEmpty()) { "Missing senderId" }
        val iv = Base64.getDecoder().decode(envelope.getString("iv"))
        val tag = Base64.getDecoder().decode(envelope.getString("tag"))
        val ciphertext = Base64.getDecoder().decode(envelope.getString("ciphertext"))
        val combined = ByteArray(ciphertext.size + tag.size)
        System.arraycopy(ciphertext, 0, combined, 0, ciphertext.size)
        System.arraycopy(tag, 0, combined, ciphertext.size, tag.size)

        val plaintext = try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(key, "AES"), GCMParameterSpec(128, iv))
            cipher.updateAAD("learntest-sync-v1:$senderId".toByteArray(Charsets.UTF_8))
            cipher.doFinal(combined)
        } catch (_: Exception) {
            throw SecurityException("Invalid OTP code or untrusted peer")
        }

        val json = JSONObject(String(plaintext, Charsets.UTF_8))
        val ts = json.optLong("_ts", 0L)
        if (kotlin.math.abs(System.currentTimeMillis() - ts) > MAX_CLOCK_SKEW_MS) {
            throw SecurityException("Sync message timestamp expired (check device clocks)")
        }
        return json
    }

    fun payloadToJson(p: SyncPayload): JSONObject = JSONObject().apply {
        put("protocol", 1)
        put("deviceId", p.deviceId)
        put("deviceName", p.deviceName)
        put("workspaceName", p.workspaceName)
        put("exportedAt", java.time.Instant.now().toString())
        put("notes", JSONArray().apply {
            p.notes.forEach { n ->
                put(JSONObject().apply {
                    put("id", n.id)
                    put("title", n.title)
                    put("content", n.content)
                    put("updatedAt", n.updatedAt)
                })
            }
        })
        put("flashcards", JSONArray().apply {
            p.flashcards.forEach { f ->
                put(JSONObject().apply {
                    put("id", f.id)
                    put("front", f.front)
                    put("back", f.back)
                    put("intervalDays", f.intervalDays)
                    put("repetitions", f.repetitions)
                    put("easeFactor", f.easeFactor)
                    put("nextReviewAt", f.nextReviewAt)
                })
            }
        })
        put("studySessions", JSONArray().apply {
            p.studySessions.forEach { s ->
                put(JSONObject().apply {
                    put("id", s.id)
                    put("kind", s.kind)
                    put("durationMinutes", s.durationMinutes)
                    put("completedAt", s.completedAt)
                })
            }
        })
        put("quizAttempts", JSONArray().apply {
            p.quizAttempts.forEach { q ->
                put(JSONObject().apply {
                    put("id", q.id)
                    put("score", q.score)
                    put("total", q.total)
                    put("completedAt", q.completedAt)
                })
            }
        })
    }

    fun payloadFromJson(j: JSONObject, workspaceId: String): SyncPayload {
        val notes = mutableListOf<StudyNote>()
        val nArr = j.optJSONArray("notes") ?: JSONArray()
        for (i in 0 until nArr.length()) {
            val o = nArr.getJSONObject(i)
            notes.add(
                StudyNote(
                    id = o.optString("id"),
                    workspaceId = workspaceId,
                    title = o.optString("title", "Untitled Note"),
                    content = o.optString("content", ""),
                    updatedAt = o.optLong("updatedAt", System.currentTimeMillis())
                )
            )
        }
        val cards = mutableListOf<Flashcard>()
        val fArr = j.optJSONArray("flashcards") ?: JSONArray()
        for (i in 0 until fArr.length()) {
            val o = fArr.getJSONObject(i)
            cards.add(
                Flashcard(
                    id = o.optString("id"),
                    workspaceId = workspaceId,
                    front = o.optString("front", ""),
                    back = o.optString("back", ""),
                    intervalDays = o.optInt("intervalDays", 0),
                    repetitions = o.optInt("repetitions", 0),
                    easeFactor = o.optDouble("easeFactor", 2.5),
                    nextReviewAt = o.optLong("nextReviewAt", 0L)
                )
            )
        }
        val sessions = mutableListOf<StudySession>()
        val sArr = j.optJSONArray("studySessions") ?: JSONArray()
        for (i in 0 until sArr.length()) {
            val o = sArr.getJSONObject(i)
            sessions.add(
                StudySession(
                    id = o.optString("id"),
                    workspaceId = workspaceId,
                    kind = o.optString("kind", "study"),
                    durationMinutes = o.optInt("durationMinutes", 1),
                    completedAt = o.optLong("completedAt", System.currentTimeMillis())
                )
            )
        }
        val attempts = mutableListOf<QuizAttempt>()
        val qArr = j.optJSONArray("quizAttempts") ?: JSONArray()
        for (i in 0 until qArr.length()) {
            val o = qArr.getJSONObject(i)
            attempts.add(
                QuizAttempt(
                    id = o.optString("id"),
                    workspaceId = workspaceId,
                    score = o.optInt("score", 0),
                    total = o.optInt("total", 1).coerceAtLeast(1),
                    completedAt = o.optLong("completedAt", System.currentTimeMillis())
                )
            )
        }
        return SyncPayload(
            deviceId = j.optString("deviceId"),
            deviceName = j.optString("deviceName", "Peer Device"),
            workspaceName = j.optString("workspaceName", "Workspace"),
            notes = notes,
            flashcards = cards,
            studySessions = sessions,
            quizAttempts = attempts
        )
    }

    fun writeFrame(socket: Socket, json: JSONObject) {
        val bytes = json.toString().toByteArray(Charsets.UTF_8)
        require(bytes.size <= MAX_FRAME_BYTES) { "Sync frame exceeds 16 MB limit" }
        val out = DataOutputStream(socket.getOutputStream())
        out.writeInt(bytes.size)
        out.write(bytes)
        out.flush()
    }

    fun readFrame(socket: Socket): JSONObject {
        val input = DataInputStream(socket.getInputStream())
        val len = input.readInt()
        require(len in 1..MAX_FRAME_BYTES) { "Invalid sync frame size" }
        val buf = ByteArray(len)
        input.readFully(buf)
        return JSONObject(String(buf, Charsets.UTF_8))
    }

    fun renderQrBitmap(content: String, sizePx: Int = 512): Bitmap? = try {
        val hints = mapOf(EncodeHintType.MARGIN to 2)
        val matrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, sizePx, sizePx, hints)
        val bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        val dark = Color.rgb(15, 41, 32)
        for (x in 0 until sizePx) {
            for (y in 0 until sizePx) {
                bmp.setPixel(x, y, if (matrix[x, y]) dark else Color.WHITE)
            }
        }
        bmp
    } catch (_: Exception) {
        null
    }
}

class DeviceSyncManager(
    context: Context,
    private val secretStore: KeystoreSecretStore,
    private val buildLocalPayload: (String) -> SyncPayload,
    private val applyIncomingPayload: (String, SyncPayload) -> SyncMergeSummary,
    private val getActiveWorkspaceId: () -> String?,
    private val onStateChanged: () -> Unit
) {
    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    private val executor = Executors.newCachedThreadPool()
    private val pendingMap = ConcurrentHashMap<String, PendingSyncRequest>()

    @Volatile
    private var serverSocket: ServerSocket? = null
    @Volatile
    private var listenPort: Int? = null
    @Volatile
    var activePairing: SyncPairingSession? = null
        private set

    val deviceId: String = prefs.getString(KEY_DEVICE_ID, null) ?: UUID.randomUUID().toString().also {
        prefs.edit().putString(KEY_DEVICE_ID, it).apply()
    }

    val deviceName: String = "${Build.MODEL.orEmpty().ifBlank { "Android" }} (Android)"

    fun getSyncMode(): SyncMode {
        val raw = prefs.getString(KEY_MODE, SyncMode.ASK.wireValue)
        return if (raw == SyncMode.AUTO.wireValue) SyncMode.AUTO else SyncMode.ASK
    }

    fun setSyncMode(mode: SyncMode) {
        prefs.edit().putString(KEY_MODE, mode.wireValue).apply()
        onStateChanged()
    }

    fun getPairedDevices(): List<PairedDevice> {
        val raw = prefs.getString(KEY_PEERS, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                PairedDevice(
                    id = o.getString("id"),
                    name = o.optString("name", "Paired Device"),
                    host = o.getString("host"),
                    port = o.getInt("port"),
                    pairedAtMs = o.optLong("pairedAtMs", 0L),
                    lastSyncedAtMs = if (o.has("lastSyncedAtMs") && !o.isNull("lastSyncedAtMs")) o.getLong("lastSyncedAtMs") else null
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun getPendingRequests(): List<PendingSyncRequest> = pendingMap.values.toList()

    private fun savePairedDevices(list: List<PairedDevice>) {
        val arr = JSONArray().apply {
            list.forEach { p ->
                put(JSONObject().apply {
                    put("id", p.id)
                    put("name", p.name)
                    put("host", p.host)
                    put("port", p.port)
                    put("pairedAtMs", p.pairedAtMs)
                    if (p.lastSyncedAtMs != null) put("lastSyncedAtMs", p.lastSyncedAtMs)
                })
            }
        }
        prefs.edit().putString(KEY_PEERS, arr.toString()).apply()
    }

    private fun storePeer(id: String, name: String, host: String, port: Int, key: ByteArray) {
        secretStore.saveApiKey("sync_peer_$id", Base64.getEncoder().encodeToString(key))
        val updated = getPairedDevices().filterNot { it.id == id }.toMutableList()
        updated.add(0, PairedDevice(id, name, host, port, System.currentTimeMillis(), null))
        savePairedDevices(updated)
    }

    private fun markPeerSynced(id: String) {
        val now = System.currentTimeMillis()
        savePairedDevices(getPairedDevices().map { if (it.id == id) it.copy(lastSyncedAtMs = now) else it })
    }

    fun removePeer(id: String) {
        secretStore.deleteApiKey("sync_peer_$id")
        savePairedDevices(getPairedDevices().filterNot { it.id == id })
        onStateChanged()
    }

    private fun readPeerKey(peerId: String): ByteArray {
        val b64 = secretStore.readApiKey("sync_peer_$peerId")
            ?: throw SecurityException("Missing encrypted key for paired device")
        return Base64.getDecoder().decode(b64)
    }

    private fun detectLanIp(): String {
        return try {
            val ifaces = NetworkInterface.getNetworkInterfaces()
            while (ifaces.hasMoreElements()) {
                val nif = ifaces.nextElement()
                if (!nif.isUp || nif.isLoopback) continue
                val addrs = nif.inetAddresses
                while (addrs.hasMoreElements()) {
                    val addr = addrs.nextElement()
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        return addr.hostAddress ?: "127.0.0.1"
                    }
                }
            }
            "127.0.0.1"
        } catch (_: Exception) {
            "127.0.0.1"
        }
    }

    @Synchronized
    fun ensureServer(preferredPort: Int = DEFAULT_PORT): Int {
        listenPort?.let { return it }
        val srv = try {
            ServerSocket(preferredPort)
        } catch (_: Exception) {
            ServerSocket(0)
        }
        serverSocket = srv
        val port = srv.localPort
        listenPort = port
        executor.execute {
            while (!srv.isClosed) {
                try {
                    val client = srv.accept()
                    executor.execute { handleIncoming(client) }
                } catch (_: Exception) {
                    break
                }
            }
        }
        return port
    }

    fun stopServer() {
        try {
            serverSocket?.close()
        } catch (_: Exception) {
        }
        serverSocket = null
        listenPort = null
    }

    fun startPairing(): SyncPairingSession {
        val port = ensureServer()
        val secretBytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
        val secretB64 = Base64.getUrlEncoder().withoutPadding().encodeToString(secretBytes)
        val otp = (100000 + SecureRandom().nextInt(900000)).toString()
        val host = detectLanIp()
        val encName = URLEncoder.encode(deviceName, "UTF-8")
        val uri = "learntest-sync://pair?v=1&id=$deviceId&name=$encName&host=$host&port=$port&secret=$secretB64"
        val qr = SyncProtocol.renderQrBitmap(uri, 480)
        val session = SyncPairingSession(
            deviceId = deviceId,
            deviceName = deviceName,
            host = host,
            port = port,
            otp = otp,
            pairingUri = uri,
            qrBitmap = qr,
            expiresAtMs = System.currentTimeMillis() + 10 * 60 * 1000L,
            secretB64 = secretB64
        )
        activePairing = session
        onStateChanged()
        return session
    }

    private fun handleIncoming(socket: Socket) {
        socket.use { sock ->
            sock.soTimeout = 15000
            try {
                val env = SyncProtocol.readFrame(sock)
                val type = env.optString("type")
                when (type) {
                    "pair_hello" -> handlePairHello(sock, env)
                    "sync_push" -> handleSyncPush(sock, env)
                    else -> SyncProtocol.writeFrame(sock, JSONObject().apply {
                        put("v", 1); put("type", "error"); put("senderId", deviceId); put("error", "Unsupported message")
                    })
                }
            } catch (e: Exception) {
                try {
                    SyncProtocol.writeFrame(sock, JSONObject().apply {
                        put("v", 1); put("type", "error"); put("senderId", deviceId); put("error", e.message ?: "Sync error")
                    })
                } catch (_: Exception) {
                }
            }
        }
    }

    private fun handlePairHello(socket: Socket, env: JSONObject) {
        val pairing = activePairing
            ?: throw SecurityException("No active pairing session")
        if (System.currentTimeMillis() > pairing.expiresAtMs) {
            throw SecurityException("Pairing code expired")
        }
        val key = SyncProtocol.deriveKey(pairing.secretB64, pairing.otp)
        val body = SyncProtocol.decryptEnvelope(env, key)
        val peerId = body.getString("deviceId")
        val peerName = body.optString("deviceName", "Paired Device")
        val remoteIp = socket.inetAddress?.hostAddress ?: "127.0.0.1"
        val remotePort = body.optInt("port", DEFAULT_PORT)
        storePeer(peerId, peerName, remoteIp, remotePort, key)

        val wsId = getActiveWorkspaceId()
        var queued = false
        val payloadJson = body.optJSONObject("payload")
        if (payloadJson != null && wsId != null) {
            val incoming = SyncProtocol.payloadFromJson(payloadJson, wsId)
            if (getSyncMode() == SyncMode.AUTO) {
                applyIncomingPayload(wsId, incoming)
                markPeerSynced(peerId)
            } else {
                queuePending(peerId, peerName, incoming)
                queued = true
            }
        }

        val ackBody = JSONObject().apply {
            put("deviceId", deviceId)
            put("deviceName", deviceName)
            put("port", listenPort ?: DEFAULT_PORT)
            put("queued", queued)
            if (wsId != null && getSyncMode() == SyncMode.AUTO) {
                put("payload", SyncProtocol.payloadToJson(buildLocalPayload(wsId)))
            }
        }
        SyncProtocol.writeFrame(socket, SyncProtocol.encryptEnvelope("pair_ack", deviceId, key, ackBody))
        onStateChanged()
    }

    private fun handleSyncPush(socket: Socket, env: JSONObject) {
        val senderId = env.getString("senderId")
        val peer = getPairedDevices().find { it.id == senderId }
            ?: throw SecurityException("Unknown device — pair again with QR & OTP")
        val key = readPeerKey(peer.id)
        val body = SyncProtocol.decryptEnvelope(env, key)
        val wsId = getActiveWorkspaceId() ?: throw IllegalStateException("No active workspace")
        val incoming = SyncProtocol.payloadFromJson(body.getJSONObject("payload"), wsId)

        var queued = false
        val resBody = JSONObject()
        if (getSyncMode() == SyncMode.AUTO) {
            applyIncomingPayload(wsId, incoming)
            markPeerSynced(peer.id)
            resBody.put("payload", SyncProtocol.payloadToJson(buildLocalPayload(wsId)))
        } else {
            queuePending(peer.id, peer.name, incoming)
            queued = true
        }
        resBody.put("queued", queued)
        SyncProtocol.writeFrame(socket, SyncProtocol.encryptEnvelope("sync_result", deviceId, key, resBody))
        onStateChanged()
    }

    private fun queuePending(peerId: String, peerName: String, payload: SyncPayload) {
        val reqId = UUID.randomUUID().toString()
        pendingMap[reqId] = PendingSyncRequest(
            id = reqId,
            peerId = peerId,
            peerName = peerName,
            noteCount = payload.notes.size,
            flashcardCount = payload.flashcards.size,
            sessionCount = payload.studySessions.size,
            quizAttemptCount = payload.quizAttempts.size,
            payload = payload
        )
    }

    fun approvePending(requestId: String, workspaceId: String): SyncMergeSummary {
        val pending = pendingMap.remove(requestId)
            ?: throw IllegalStateException("Pending request not found")
        val summary = applyIncomingPayload(workspaceId, pending.payload)
        markPeerSynced(pending.peerId)
        onStateChanged()
        return summary
    }

    fun rejectPending(requestId: String) {
        pendingMap.remove(requestId)
        onStateChanged()
    }

    private fun sendRequest(host: String, port: Int, env: JSONObject): JSONObject {
        Socket().use { sock ->
            sock.connect(InetSocketAddress(host, port), 10000)
            sock.soTimeout = 15000
            SyncProtocol.writeFrame(sock, env)
            return SyncProtocol.readFrame(sock)
        }
    }

    fun pairWithPeer(pairingUri: String, otp: String, workspaceId: String): SyncPairResult {
        val parsed = SyncProtocol.parsePairingUri(pairingUri)
        val key = SyncProtocol.deriveKey(parsed.secretB64, otp)
        val localPort = ensureServer()
        val helloBody = JSONObject().apply {
            put("deviceId", deviceId)
            put("deviceName", deviceName)
            put("port", localPort)
            put("payload", SyncProtocol.payloadToJson(buildLocalPayload(workspaceId)))
        }
        val res = sendRequest(parsed.host, parsed.port, SyncProtocol.encryptEnvelope("pair_hello", deviceId, key, helloBody))
        if (res.optString("type") == "error") {
            throw SecurityException(res.optString("error", "Pairing rejected"))
        }
        val ack = SyncProtocol.decryptEnvelope(res, key)
        val peerName = ack.optString("deviceName", parsed.deviceName)
        storePeer(ack.optString("deviceId", parsed.deviceId), peerName, parsed.host, parsed.port, key)

        var summary: SyncMergeSummary? = null
        var queued = ack.optBoolean("queued", false)
        val payloadJson = ack.optJSONObject("payload")
        if (payloadJson != null) {
            val incoming = SyncProtocol.payloadFromJson(payloadJson, workspaceId)
            if (getSyncMode() == SyncMode.AUTO) {
                summary = applyIncomingPayload(workspaceId, incoming)
                markPeerSynced(parsed.deviceId)
            } else {
                queuePending(parsed.deviceId, peerName, incoming)
                queued = true
            }
        }
        onStateChanged()
        return SyncPairResult(peerName, summary, queued)
    }

    fun syncNow(peerId: String, workspaceId: String): SyncPairResult {
        val peer = getPairedDevices().find { it.id == peerId }
            ?: throw IllegalStateException("Paired device not found")
        val key = readPeerKey(peer.id)
        val body = JSONObject().apply {
            put("payload", SyncProtocol.payloadToJson(buildLocalPayload(workspaceId)))
        }
        val res = sendRequest(peer.host, peer.port, SyncProtocol.encryptEnvelope("sync_push", deviceId, key, body))
        if (res.optString("type") == "error") {
            throw IllegalStateException(res.optString("error", "Sync rejected"))
        }
        val ack = SyncProtocol.decryptEnvelope(res, key)
        var summary: SyncMergeSummary? = null
        var queued = ack.optBoolean("queued", false)
        val payloadJson = ack.optJSONObject("payload")
        if (payloadJson != null) {
            val incoming = SyncProtocol.payloadFromJson(payloadJson, workspaceId)
            if (getSyncMode() == SyncMode.AUTO) {
                summary = applyIncomingPayload(workspaceId, incoming)
                markPeerSynced(peer.id)
            } else {
                queuePending(peer.id, peer.name, incoming)
                queued = true
            }
        }
        onStateChanged()
        return SyncPairResult(peer.name, summary, queued)
    }

    companion object {
        private const val PREFS_NAME = "learntest_sync_prefs"
        private const val KEY_DEVICE_ID = "sync_device_id"
        private const val KEY_MODE = "sync_mode"
        private const val KEY_PEERS = "sync_peers"
        private const val DEFAULT_PORT = 43197
    }
}
