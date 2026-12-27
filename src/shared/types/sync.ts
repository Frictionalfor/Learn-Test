export type SyncMode = 'auto' | 'ask'

export type NoteExportFormat = 'pdf' | 'txt' | 'docx'

export interface NoteExportResult {
  canceled: boolean
  filePath?: string
  fileName?: string
  format: NoteExportFormat
  sizeBytes?: number
}

export interface SyncNoteRecord {
  id: string
  title: string
  content: string
  updatedAt: number
  deleted?: boolean
}

export interface SyncFlashcardRecord {
  id: string
  front: string
  back: string
  intervalDays: number
  repetitions: number
  easeFactor: number
  nextReviewAt: number
}

export interface SyncStudySessionRecord {
  id: string
  kind: string
  durationMinutes: number
  completedAt: number
}

export interface SyncQuizAttemptRecord {
  id: string
  score: number
  total: number
  completedAt: number
}

export interface SyncPayload {
  protocol: 1
  deviceId: string
  deviceName: string
  workspaceName: string
  exportedAt: string
  notes: SyncNoteRecord[]
  flashcards: SyncFlashcardRecord[]
  studySessions: SyncStudySessionRecord[]
  quizAttempts: SyncQuizAttemptRecord[]
}

export interface SyncMergeSummary {
  notesAdded: number
  notesUpdated: number
  flashcardsAdded: number
  flashcardsUpdated: number
  sessionsAdded: number
  quizAttemptsAdded: number
  appliedAt: string
  peerName: string
}

export interface SyncPairingSession {
  deviceId: string
  deviceName: string
  host: string
  port: number
  otp: string
  pairingUri: string
  qrDataUrl: string
  expiresAt: string
}

export interface PairedDevice {
  id: string
  name: string
  host: string
  port: number
  pairedAt: string
  lastSyncedAt: string | null
}

export interface PendingSyncRequest {
  id: string
  peerId: string
  peerName: string
  receivedAt: string
  noteCount: number
  flashcardCount: number
  sessionCount: number
  quizAttemptCount: number
}

export interface SyncStatus {
  deviceId: string
  deviceName: string
  syncMode: SyncMode
  serverRunning: boolean
  listenHost: string
  listenPort: number | null
  pairedDevices: PairedDevice[]
  pendingRequests: PendingSyncRequest[]
  activePairing: SyncPairingSession | null
  lastSync: SyncMergeSummary | null
}
