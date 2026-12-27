import crypto from 'crypto'
import net from 'net'
import os from 'os'
import QRCode from 'qrcode'
import type Database from 'better-sqlite3'
import type { CredentialStorage } from '../security/credentialStorage'
import type { SettingsRepository } from '../database/repositories/SettingsRepository'
import type { WorkspaceRepository } from '../database/repositories/WorkspaceRepository'
import { createAppError } from '@shared/types/error'
import type {
  PairedDevice,
  PendingSyncRequest,
  SyncFlashcardRecord,
  SyncMergeSummary,
  SyncMode,
  SyncNoteRecord,
  SyncPairingSession,
  SyncPayload,
  SyncQuizAttemptRecord,
  SyncStatus,
  SyncStudySessionRecord
} from '@shared/types/sync'

const PROTOCOL_VERSION = 1
const MAX_FRAME_BYTES = 16 * 1024 * 1024 // 16 MB
const PAIRING_TTL_MS = 10 * 60 * 1000 // 10 min
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000 // 5 min replay window
const DEFAULT_PORT = 43197

const SETTING_DEVICE_ID = 'sync.deviceId'
const SETTING_MODE = 'sync.mode'
const SETTING_PEERS = 'sync.peers'

interface StoredPeerRecord extends PairedDevice {
  secretRef: string
}

interface ActivePairingInternal extends SyncPairingSession {
  secretB64: string
  expiresAtMs: number
}

interface PendingSyncInternal extends PendingSyncRequest {
  payload: SyncPayload
}

interface EncryptedEnvelope {
  v: 1
  type:
    | 'pair_hello'
    | 'pair_ack'
    | 'sync_push'
    | 'sync_result'
    | 'error'
  senderId: string
  iv: string
  tag: string
  ciphertext: string
}

export interface ParsedPairingUri {
  version: number
  deviceId: string
  deviceName: string
  host: string
  port: number
  secretB64: string
}

export function deriveSyncKey(secretB64: string, otp: string): Buffer {
  const secret = Buffer.from(secretB64, 'base64url')
  const h = crypto.createHash('sha256')
  h.update('learntest-sync-v1:')
  h.update(secret)
  h.update(':')
  h.update(otp.trim())
  return h.digest()
}

export function parsePairingUri(raw: string): ParsedPairingUri {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw createAppError('VALIDATION', 'Invalid pairing code or QR URI')
  }
  if (url.protocol !== 'learntest-sync:') {
    throw createAppError('VALIDATION', 'Unsupported pairing protocol')
  }
  const v = Number(url.searchParams.get('v') || '0')
  const deviceId = (url.searchParams.get('id') || '').trim()
  const deviceName = (url.searchParams.get('name') || 'Learn&Test Device').trim()
  const host = (url.searchParams.get('host') || '').trim()
  const port = Number(url.searchParams.get('port') || '0')
  const secretB64 = (url.searchParams.get('secret') || '').trim()

  if (v !== PROTOCOL_VERSION || !deviceId || !host || !secretB64) {
    throw createAppError('VALIDATION', 'Pairing URI is missing required fields')
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw createAppError('VALIDATION', 'Pairing URI contains an invalid port')
  }
  const secretBytes = Buffer.from(secretB64, 'base64url')
  if (secretBytes.length < 16) {
    throw createAppError('VALIDATION', 'Pairing secret is too short')
  }
  return { version: v, deviceId, deviceName, host, port, secretB64 }
}

function encryptEnvelope(
  type: EncryptedEnvelope['type'],
  senderId: string,
  key: Buffer,
  body: Record<string, unknown>
): EncryptedEnvelope {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const aad = Buffer.from(`learntest-sync-v1:${senderId}`, 'utf8')
  cipher.setAAD(aad)
  const plaintext = Buffer.from(
    JSON.stringify({
      ...body,
      _ts: Date.now(),
      _nonce: crypto.randomUUID()
    }),
    'utf8'
  )
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const tag = cipher.getAuthTag()
  return {
    v: 1,
    type,
    senderId,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: ciphertext.toString('base64')
  }
}

function decryptEnvelope<T = Record<string, unknown>>(
  envelope: EncryptedEnvelope,
  key: Buffer
): T {
  if (!envelope || envelope.v !== 1 || !envelope.senderId) {
    throw createAppError('SECURITY', 'Invalid sync envelope')
  }
  const iv = Buffer.from(envelope.iv, 'base64')
  const tag = Buffer.from(envelope.tag, 'base64')
  const ciphertext = Buffer.from(envelope.ciphertext, 'base64')
  if (iv.length !== 12 || tag.length !== 16) {
    throw createAppError('SECURITY', 'Malformed encrypted sync frame')
  }
  let plaintext: Buffer
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAAD(Buffer.from(`learntest-sync-v1:${envelope.senderId}`, 'utf8'))
    decipher.setAuthTag(tag)
    plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()])
  } catch {
    throw createAppError('AUTHENTICATION', 'Invalid OTP code or untrusted peer')
  }
  const parsed = JSON.parse(plaintext.toString('utf8')) as Record<string, unknown>
  const ts = typeof parsed._ts === 'number' ? parsed._ts : 0
  if (Math.abs(Date.now() - ts) > MAX_CLOCK_SKEW_MS) {
    throw createAppError('SECURITY', 'Sync message timestamp expired (check device clocks)')
  }
  return parsed as T
}

function writeFrame(socket: net.Socket, payload: unknown): void {
  const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8')
  if (jsonBuf.length > MAX_FRAME_BYTES) {
    throw createAppError('VALIDATION', 'Sync payload exceeds 16 MB limit')
  }
  const header = Buffer.alloc(4)
  header.writeUInt32BE(jsonBuf.length, 0)
  socket.write(Buffer.concat([header, jsonBuf]))
}

function readOneFrame(socket: net.Socket, timeoutMs = 15000): Promise<EncryptedEnvelope> {
  return new Promise((resolve, reject) => {
    let buffer = Buffer.alloc(0)
    let expectedLen: number | null = null
    let settled = false

    const finish = (err: Error | null, value?: EncryptedEnvelope) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      socket.removeListener('data', onData)
      socket.removeListener('error', onError)
      socket.removeListener('close', onClose)
      if (err) reject(err)
      else resolve(value!)
    }

    const timer = setTimeout(() => {
      finish(createAppError('NETWORK', 'Timed out waiting for sync peer response'))
    }, timeoutMs)

    const onError = (err: Error) => finish(createAppError('NETWORK', err.message))
    const onClose = () => finish(createAppError('NETWORK', 'Sync peer closed connection'))

    const onData = (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk])
      if (expectedLen === null && buffer.length >= 4) {
        expectedLen = buffer.readUInt32BE(0)
        if (expectedLen <= 0 || expectedLen > MAX_FRAME_BYTES) {
          finish(createAppError('SECURITY', 'Invalid sync frame length'))
          return
        }
      }
      if (expectedLen !== null && buffer.length >= 4 + expectedLen) {
        const body = buffer.subarray(4, 4 + expectedLen)
        try {
          const parsed = JSON.parse(body.toString('utf8')) as EncryptedEnvelope
          finish(null, parsed)
        } catch {
          finish(createAppError('VALIDATION', 'Malformed sync JSON frame'))
        }
      }
    }

    socket.on('data', onData)
    socket.on('error', onError)
    socket.on('close', onClose)
  })
}

function detectLanIp(): string {
  const ifaces = os.networkInterfaces()
  for (const name of Object.keys(ifaces)) {
    const list = ifaces[name] || []
    for (const iface of list) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address
      }
    }
  }
  return '127.0.0.1'
}

export class SyncService {
  private server: net.Server | null = null
  private listenPort: number | null = null
  private listenHost = '0.0.0.0'
  private deviceId: string
  private deviceName: string
  private activePairing: ActivePairingInternal | null = null
  private pendingRequests = new Map<string, PendingSyncInternal>()
  private lastSync: SyncMergeSummary | null = null
  private activeWorkspaceIdProvider: () => string | null

  constructor(
    private db: Database.Database,
    private settingsRepo: SettingsRepository,
    private workspaceRepo: WorkspaceRepository,
    private credStorage: CredentialStorage,
    options?: {
      deviceName?: string
      preferredHost?: string
      preferredPort?: number
      activeWorkspaceIdProvider?: () => string | null
    }
  ) {
    let storedId = this.settingsRepo.get(SETTING_DEVICE_ID)
    if (!storedId) {
      storedId = crypto.randomUUID()
      this.settingsRepo.set(SETTING_DEVICE_ID, storedId)
    }
    this.deviceId = storedId
    this.deviceName = options?.deviceName || `${os.hostname()} (Desktop)`
    this.listenHost = options?.preferredHost || detectLanIp()
    this.activeWorkspaceIdProvider =
      options?.activeWorkspaceIdProvider || (() => this.workspaceRepo.list()[0]?.id ?? null)
  }

  getSyncMode(): SyncMode {
    const raw = this.settingsRepo.get(SETTING_MODE)
    return raw === 'auto' ? 'auto' : 'ask'
  }

  setMode(mode: SyncMode): SyncStatus {
    this.settingsRepo.set(SETTING_MODE, mode === 'auto' ? 'auto' : 'ask')
    return this.getStatus()
  }

  private loadPeerRecords(): StoredPeerRecord[] {
    const raw = this.settingsRepo.get(SETTING_PEERS)
    if (!raw) return []
    try {
      const parsed = JSON.parse(raw) as StoredPeerRecord[]
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  private savePeerRecords(peers: StoredPeerRecord[]): void {
    this.settingsRepo.set(SETTING_PEERS, JSON.stringify(peers))
  }

  private getPeerKey(peer: StoredPeerRecord): Buffer {
    let b64: string
    try {
      b64 = this.credStorage.decrypt(peer.secretRef)
    } catch {
      throw createAppError('AUTHENTICATION', `Missing or unreadable key for peer "${peer.name}"`)
    }
    return Buffer.from(b64, 'base64')
  }

  private storePeer(id: string, name: string, host: string, port: number, key: Buffer): void {
    const secretRef = this.credStorage.encrypt(key.toString('base64'))
    const peers = this.loadPeerRecords().filter((p) => p.id !== id)
    peers.unshift({
      id,
      name,
      host,
      port,
      secretRef,
      pairedAt: new Date().toISOString(),
      lastSyncedAt: null
    })
    this.savePeerRecords(peers)
  }

  private markPeerSynced(peerId: string): void {
    const now = new Date().toISOString()
    const peers = this.loadPeerRecords().map((p) =>
      p.id === peerId ? { ...p, lastSyncedAt: now } : p
    )
    this.savePeerRecords(peers)
  }

  removePeer(peerId: string): SyncStatus {
    const peers = this.loadPeerRecords()
    this.savePeerRecords(peers.filter((p) => p.id !== peerId))
    return this.getStatus()
  }

  async ensureServer(port = DEFAULT_PORT, bindHost = '0.0.0.0'): Promise<number> {
    if (this.server && this.listenPort !== null) {
      return this.listenPort
    }

    const startOn = (targetPort: number): Promise<number> =>
      new Promise((resolve, reject) => {
        const srv = net.createServer((socket) => {
          this.handleIncomingSocket(socket).catch(() => {
            try {
              socket.destroy()
            } catch {
              // Ignore
            }
          })
        })
        srv.once('error', reject)
        srv.listen(targetPort, bindHost, () => {
          const addr = srv.address()
          const resolvedPort = typeof addr === 'object' && addr ? addr.port : targetPort
          this.server = srv
          this.listenPort = resolvedPort
          resolve(resolvedPort)
        })
      })

    try {
      return await startOn(port)
    } catch {
      return await startOn(0)
    }
  }

  async stop(): Promise<void> {
    if (!this.server) return
    const srv = this.server
    this.server = null
    this.listenPort = null
    await new Promise<void>((resolve) => srv.close(() => resolve()))
  }

  async startPairing(bindPort = DEFAULT_PORT, bindHost = '0.0.0.0'): Promise<SyncPairingSession> {
    const port = await this.ensureServer(bindPort, bindHost)
    const secretB64 = crypto.randomBytes(32).toString('base64url')
    const otp = String(crypto.randomInt(100000, 1000000))
    const host = bindHost === '127.0.0.1' ? '127.0.0.1' : this.listenHost
    const params = new URLSearchParams({
      v: String(PROTOCOL_VERSION),
      id: this.deviceId,
      name: this.deviceName,
      host,
      port: String(port),
      secret: secretB64
    })
    const pairingUri = `learntest-sync://pair?${params.toString()}`
    const qrDataUrl = await QRCode.toDataURL(pairingUri, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 260,
      color: { dark: '#0f2920', light: '#ffffff' }
    })
    const expiresAtMs = Date.now() + PAIRING_TTL_MS
    const session: ActivePairingInternal = {
      deviceId: this.deviceId,
      deviceName: this.deviceName,
      host,
      port,
      otp,
      pairingUri,
      qrDataUrl,
      expiresAt: new Date(expiresAtMs).toISOString(),
      secretB64,
      expiresAtMs
    }
    this.activePairing = session
    return {
      deviceId: session.deviceId,
      deviceName: session.deviceName,
      host: session.host,
      port: session.port,
      otp: session.otp,
      pairingUri: session.pairingUri,
      qrDataUrl: session.qrDataUrl,
      expiresAt: session.expiresAt
    }
  }

  private sanitizePairing(s: ActivePairingInternal | null): SyncPairingSession | null {
    if (!s || Date.now() > s.expiresAtMs) return null
    return {
      deviceId: s.deviceId,
      deviceName: s.deviceName,
      host: s.host,
      port: s.port,
      otp: s.otp,
      pairingUri: s.pairingUri,
      qrDataUrl: s.qrDataUrl,
      expiresAt: s.expiresAt
    }
  }

  getStatus(): SyncStatus {
    return {
      deviceId: this.deviceId,
      deviceName: this.deviceName,
      syncMode: this.getSyncMode(),
      serverRunning: this.server !== null,
      listenHost: this.listenHost,
      listenPort: this.listenPort,
      pairedDevices: this.loadPeerRecords().map(({ secretRef: _ref, ...rest }) => rest),
      pendingRequests: Array.from(this.pendingRequests.values()).map(
        ({ payload: _payload, ...meta }) => meta
      ),
      activePairing: this.sanitizePairing(this.activePairing),
      lastSync: this.lastSync
    }
  }

  private async handleIncomingSocket(socket: net.Socket): Promise<void> {
    try {
      const envelope = await readOneFrame(socket)
      if (envelope.type === 'pair_hello') {
        await this.handlePairHello(socket, envelope)
        return
      }
      if (envelope.type === 'sync_push') {
        await this.handleSyncPush(socket, envelope)
        return
      }
      writeFrame(socket, { v: 1, type: 'error', senderId: this.deviceId, error: 'Unsupported message' })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync error'
      try {
        writeFrame(socket, { v: 1, type: 'error', senderId: this.deviceId, error: msg })
      } catch {
        // Ignore write error on closed socket
      }
    } finally {
      socket.end()
    }
  }

  private async handlePairHello(socket: net.Socket, envelope: EncryptedEnvelope): Promise<void> {
    if (!this.activePairing || Date.now() > this.activePairing.expiresAtMs) {
      throw createAppError('AUTHENTICATION', 'No active pairing session or pairing code expired')
    }
    const key = deriveSyncKey(this.activePairing.secretB64, this.activePairing.otp)
    const body = decryptEnvelope<{
      deviceId: string
      deviceName: string
      port?: number
      payload?: SyncPayload
    }>(envelope, key)

    const remoteIp = (socket.remoteAddress || '').replace(/^::ffff:/, '') || '127.0.0.1'
    const remotePort = typeof body.port === 'number' && body.port > 0 ? body.port : DEFAULT_PORT
    this.storePeer(body.deviceId, body.deviceName || 'Paired Device', remoteIp, remotePort, key)

    const workspaceId = this.activeWorkspaceIdProvider()
    let queued = false
    let summary: SyncMergeSummary | null = null
    if (body.payload && workspaceId) {
      if (this.getSyncMode() === 'auto') {
        summary = this.applyPayload(workspaceId, body.payload)
        this.markPeerSynced(body.deviceId)
      } else {
        this.queuePending(body.deviceId, body.deviceName || 'Paired Device', body.payload)
        queued = true
      }
    }

    const ackPayload =
      workspaceId && this.getSyncMode() === 'auto'
        ? this.buildPayload(workspaceId)
        : undefined

    const ack = encryptEnvelope('pair_ack', this.deviceId, key, {
      deviceId: this.deviceId,
      deviceName: this.deviceName,
      port: this.listenPort || DEFAULT_PORT,
      syncMode: this.getSyncMode(),
      queued,
      summary,
      payload: ackPayload
    })
    writeFrame(socket, ack)
  }

  private async handleSyncPush(socket: net.Socket, envelope: EncryptedEnvelope): Promise<void> {
    const peer = this.loadPeerRecords().find((p) => p.id === envelope.senderId)
    if (!peer) {
      throw createAppError('AUTHENTICATION', 'Unknown device — pair again with QR & OTP')
    }
    const key = this.getPeerKey(peer)
    const body = decryptEnvelope<{ payload: SyncPayload }>(envelope, key)
    if (!body.payload) {
      throw createAppError('VALIDATION', 'Missing sync payload')
    }
    const workspaceId = this.activeWorkspaceIdProvider()
    if (!workspaceId) {
      throw createAppError('DATABASE', 'No active workspace available to sync into')
    }

    let queued = false
    let summary: SyncMergeSummary | null = null
    let responsePayload: SyncPayload | undefined
    if (this.getSyncMode() === 'auto') {
      summary = this.applyPayload(workspaceId, body.payload)
      this.markPeerSynced(peer.id)
      responsePayload = this.buildPayload(workspaceId)
    } else {
      this.queuePending(peer.id, peer.name, body.payload)
      queued = true
    }

    const res = encryptEnvelope('sync_result', this.deviceId, key, {
      queued,
      summary,
      payload: responsePayload
    })
    writeFrame(socket, res)
  }

  private queuePending(peerId: string, peerName: string, payload: SyncPayload): PendingSyncRequest {
    const id = crypto.randomUUID()
    const item: PendingSyncInternal = {
      id,
      peerId,
      peerName,
      receivedAt: new Date().toISOString(),
      noteCount: payload.notes.length,
      flashcardCount: payload.flashcards.length,
      sessionCount: payload.studySessions.length,
      quizAttemptCount: payload.quizAttempts.length,
      payload
    }
    this.pendingRequests.set(id, item)
    return item
  }

  approvePending(requestId: string, workspaceId: string): { status: SyncStatus; summary: SyncMergeSummary } {
    const pending = this.pendingRequests.get(requestId)
    if (!pending) {
      throw createAppError('VALIDATION', 'Pending sync request not found or already handled')
    }
    const summary = this.applyPayload(workspaceId, pending.payload)
    this.markPeerSynced(pending.peerId)
    this.pendingRequests.delete(requestId)
    return { status: this.getStatus(), summary }
  }

  rejectPending(requestId: string): SyncStatus {
    this.pendingRequests.delete(requestId)
    return this.getStatus()
  }

  private async sendEncryptedRequest(
    host: string,
    port: number,
    envelope: EncryptedEnvelope
  ): Promise<EncryptedEnvelope> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host, port })
      let settled = false
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true
          socket.destroy()
          reject(createAppError('NETWORK', `Could not reach sync peer at ${host}:${port}`))
        }
      }, 15000)

      socket.once('error', (err) => {
        if (!settled) {
          settled = true
          clearTimeout(timer)
          reject(createAppError('NETWORK', `Connection failed: ${err.message}`))
        }
      })

      socket.once('connect', () => {
        try {
          writeFrame(socket, envelope)
        } catch (err) {
          if (!settled) {
            settled = true
            clearTimeout(timer)
            socket.destroy()
            reject(err)
          }
          return
        }
        readOneFrame(socket)
          .then((res) => {
            if (!settled) {
              settled = true
              clearTimeout(timer)
              socket.end()
              resolve(res)
            }
          })
          .catch((err) => {
            if (!settled) {
              settled = true
              clearTimeout(timer)
              socket.destroy()
              reject(err)
            }
          })
      })
    })
  }

  async pairWithPeer(
    pairingUri: string,
    otp: string,
    workspaceId: string
  ): Promise<{ status: SyncStatus; summary: SyncMergeSummary | null; queued: boolean }> {
    const parsed = parsePairingUri(pairingUri)
    const key = deriveSyncKey(parsed.secretB64, otp)
    const localPayload = this.buildPayload(workspaceId)
    const hello = encryptEnvelope('pair_hello', this.deviceId, key, {
      deviceId: this.deviceId,
      deviceName: this.deviceName,
      port: this.listenPort || DEFAULT_PORT,
      payload: localPayload
    })

    const response = await this.sendEncryptedRequest(parsed.host, parsed.port, hello)
    if (response.type === 'error') {
      const msg = (response as unknown as { error?: string }).error || 'Pairing rejected by peer'
      throw createAppError('AUTHENTICATION', msg)
    }
    const ack = decryptEnvelope<{
      deviceId: string
      deviceName: string
      port?: number
      queued?: boolean
      payload?: SyncPayload
    }>(response, key)

    this.storePeer(ack.deviceId || parsed.deviceId, ack.deviceName || parsed.deviceName, parsed.host, parsed.port, key)

    let summary: SyncMergeSummary | null = null
    let queued = false
    if (ack.payload) {
      if (this.getSyncMode() === 'auto') {
        summary = this.applyPayload(workspaceId, ack.payload)
        this.markPeerSynced(parsed.deviceId)
      } else {
        this.queuePending(parsed.deviceId, ack.deviceName || parsed.deviceName, ack.payload)
        queued = true
      }
    }
    return { status: this.getStatus(), summary, queued: queued || Boolean(ack.queued) }
  }

  async syncNow(
    peerId: string,
    workspaceId: string
  ): Promise<{ status: SyncStatus; summary: SyncMergeSummary | null; queued: boolean }> {
    const peer = this.loadPeerRecords().find((p) => p.id === peerId)
    if (!peer) {
      throw createAppError('VALIDATION', 'Paired device not found')
    }
    const key = this.getPeerKey(peer)
    const localPayload = this.buildPayload(workspaceId)
    const req = encryptEnvelope('sync_push', this.deviceId, key, {
      payload: localPayload
    })

    const response = await this.sendEncryptedRequest(peer.host, peer.port, req)
    if (response.type === 'error') {
      const msg = (response as unknown as { error?: string }).error || 'Sync rejected by peer'
      throw createAppError('NETWORK', msg)
    }
    const body = decryptEnvelope<{
      queued?: boolean
      summary?: SyncMergeSummary | null
      payload?: SyncPayload
    }>(response, key)

    let summary: SyncMergeSummary | null = null
    let queued = Boolean(body.queued)
    if (body.payload) {
      if (this.getSyncMode() === 'auto') {
        summary = this.applyPayload(workspaceId, body.payload)
        this.markPeerSynced(peer.id)
      } else {
        this.queuePending(peer.id, peer.name, body.payload)
        queued = true
      }
    }
    return { status: this.getStatus(), summary, queued }
  }

  buildPayload(workspaceId: string): SyncPayload {
    const ws = this.workspaceRepo.get(workspaceId)
    const noteRows = this.db
      .prepare(
        `SELECT id, title, content, updated_at as updatedAt
         FROM notes
         WHERE workspace_id = ?`
      )
      .all(workspaceId) as Array<{ id: string; title: string; content: string; updatedAt: string }>

    const notes: SyncNoteRecord[] = noteRows.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      updatedAt: Date.parse(n.updatedAt) || Date.now()
    }))

    const flashRows = this.db
      .prepare(
        `SELECT id, front, back, review_count as reviewCount, next_review_at as nextReviewAt
         FROM flashcards
         WHERE workspace_id = ?`
      )
      .all(workspaceId) as Array<{
      id: string
      front: string
      back: string
      reviewCount: number
      nextReviewAt: string | null
    }>

    const flashcards: SyncFlashcardRecord[] = flashRows.map((f) => ({
      id: f.id,
      front: f.front,
      back: f.back,
      intervalDays: f.reviewCount > 0 ? Math.max(1, f.reviewCount * 2) : 0,
      repetitions: f.reviewCount || 0,
      easeFactor: 2.5,
      nextReviewAt: f.nextReviewAt ? Date.parse(f.nextReviewAt) || 0 : 0
    }))

    const sessionRows = this.db
      .prepare(
        `SELECT id, ended_at as endedAt, started_at as startedAt, duration_seconds as durationSeconds
         FROM study_sessions
         WHERE workspace_id = ?`
      )
      .all(workspaceId) as Array<{
      id: string
      endedAt: string | null
      startedAt: string
      durationSeconds: number | null
    }>

    const studySessions: SyncStudySessionRecord[] = sessionRows.map((s) => ({
      id: s.id,
      kind: 'study',
      durationMinutes: Math.max(1, Math.round((s.durationSeconds || 0) / 60)),
      completedAt: Date.parse(s.endedAt || s.startedAt) || Date.now()
    }))

    const testRows = this.db
      .prepare(
        `SELECT id, score, question_count as questionCount, completed_at as completedAt
         FROM tests
         WHERE workspace_id = ? AND completed_at IS NOT NULL`
      )
      .all(workspaceId) as Array<{
      id: string
      score: number | null
      questionCount: number
      completedAt: string
    }>

    const quizAttempts: SyncQuizAttemptRecord[] = testRows.map((t) => ({
      id: t.id,
      score: Math.round(t.score || 0),
      total: Math.max(1, t.questionCount || 1),
      completedAt: Date.parse(t.completedAt) || Date.now()
    }))

    return {
      protocol: 1,
      deviceId: this.deviceId,
      deviceName: this.deviceName,
      workspaceName: ws?.name || 'Workspace',
      exportedAt: new Date().toISOString(),
      notes,
      flashcards,
      studySessions,
      quizAttempts
    }
  }

  applyPayload(workspaceId: string, payload: SyncPayload): SyncMergeSummary {
    let notesAdded = 0
    let notesUpdated = 0
    let flashcardsAdded = 0
    let flashcardsUpdated = 0
    let sessionsAdded = 0
    let quizAttemptsAdded = 0

    const tx = this.db.transaction(() => {
      // 1. Notes: Last-Write-Wins by updatedAt
      const getNote = this.db.prepare(
        `SELECT id, updated_at as updatedAt FROM notes WHERE id = ?`
      )
      const insertNote = this.db.prepare(
        `INSERT INTO notes (id, workspace_id, title, content, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      const updateNote = this.db.prepare(
        `UPDATE notes SET title = ?, content = ?, updated_at = ? WHERE id = ?`
      )
      for (const n of payload.notes || []) {
        if (!n.id) continue
        const iso = new Date(n.updatedAt || Date.now()).toISOString()
        const existing = getNote.get(n.id) as { id: string; updatedAt: string } | undefined
        if (!existing) {
          insertNote.run(n.id, workspaceId, n.title || 'Untitled Note', n.content || '', iso, iso)
          notesAdded++
        } else {
          const existingMs = Date.parse(existing.updatedAt) || 0
          if ((n.updatedAt || 0) > existingMs) {
            updateNote.run(n.title || 'Untitled Note', n.content || '', iso, n.id)
            notesUpdated++
          }
        }
      }

      // 2. Flashcards: Keep higher repetition progress
      const getCard = this.db.prepare(
        `SELECT id, review_count as reviewCount, next_review_at as nextReviewAt FROM flashcards WHERE id = ?`
      )
      const insertCard = this.db.prepare(
        `INSERT INTO flashcards (id, workspace_id, front, back, review_count, correct_count, incorrect_count, next_review_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`
      )
      const updateCard = this.db.prepare(
        `UPDATE flashcards SET front = ?, back = ?, review_count = ?, next_review_at = ?, updated_at = ? WHERE id = ?`
      )
      const nowIso = new Date().toISOString()
      for (const f of payload.flashcards || []) {
        if (!f.id) continue
        const nextIso = f.nextReviewAt > 0 ? new Date(f.nextReviewAt).toISOString() : null
        const existing = getCard.get(f.id) as
          | { id: string; reviewCount: number; nextReviewAt: string | null }
          | undefined
        if (!existing) {
          insertCard.run(
            f.id,
            workspaceId,
            f.front || '',
            f.back || '',
            f.repetitions || 0,
            f.repetitions || 0,
            nextIso,
            nowIso,
            nowIso
          )
          flashcardsAdded++
        } else {
          const existingNext = existing.nextReviewAt ? Date.parse(existing.nextReviewAt) || 0 : 0
          const incomingBetter =
            (f.repetitions || 0) > (existing.reviewCount || 0) ||
            ((f.repetitions || 0) === (existing.reviewCount || 0) &&
              (f.nextReviewAt || 0) > existingNext)
          if (incomingBetter) {
            updateCard.run(
              f.front || '',
              f.back || '',
              f.repetitions || 0,
              nextIso,
              nowIso,
              f.id
            )
            flashcardsUpdated++
          }
        }
      }

      // 3. Study sessions: Idempotent union by id
      const insertSession = this.db.prepare(
        `INSERT OR IGNORE INTO study_sessions (id, workspace_id, started_at, ended_at, duration_seconds)
         VALUES (?, ?, ?, ?, ?)`
      )
      for (const s of payload.studySessions || []) {
        if (!s.id) continue
        const durSec = Math.max(0, Math.round((s.durationMinutes || 0) * 60))
        const endMs = s.completedAt || Date.now()
        const startIso = new Date(endMs - durSec * 1000).toISOString()
        const endIso = new Date(endMs).toISOString()
        const info = insertSession.run(s.id, workspaceId, startIso, endIso, durSec)
        if (info.changes > 0) sessionsAdded++
      }

      // 4. Quiz attempts (tests): Idempotent union by id
      const insertTest = this.db.prepare(
        `INSERT OR IGNORE INTO tests (id, workspace_id, title, question_count, score, percentage, created_at, completed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      for (const q of payload.quizAttempts || []) {
        if (!q.id) continue
        const total = Math.max(1, q.total || 1)
        const score = Math.max(0, q.score || 0)
        const pct = Math.round((score / total) * 100)
        const completedIso = new Date(q.completedAt || Date.now()).toISOString()
        const info = insertTest.run(
          q.id,
          workspaceId,
          'Synced Quiz Attempt',
          total,
          score,
          pct,
          completedIso,
          completedIso
        )
        if (info.changes > 0) quizAttemptsAdded++
      }
    })

    tx()

    const summary: SyncMergeSummary = {
      notesAdded,
      notesUpdated,
      flashcardsAdded,
      flashcardsUpdated,
      sessionsAdded,
      quizAttemptsAdded,
      appliedAt: new Date().toISOString(),
      peerName: payload.deviceName || 'Peer Device'
    }
    this.lastSync = summary
    return summary
  }
}
