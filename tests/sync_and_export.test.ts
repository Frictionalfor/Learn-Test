import fs from 'fs'
import os from 'os'
import path from 'path'
import crypto from 'crypto'
import { afterEach, describe, expect, it } from 'vitest'
import mammoth from 'mammoth'
import { PDFParse } from 'pdf-parse'
import { DatabaseConnection } from '../src/main/database/connection'
import { SettingsRepository } from '../src/main/database/repositories/SettingsRepository'
import { WorkspaceRepository } from '../src/main/database/repositories/WorkspaceRepository'
import { NoteRepository } from '../src/main/database/repositories/NoteRepository'
import { CredentialStorage } from '../src/main/security/credentialStorage'
import {
  exportNotesToDocx,
  exportNotesToPdf,
  exportNotesToTxt
} from '../src/main/utils/noteExporters'
import { SyncService, parsePairingUri } from '../src/main/services/SyncService'

const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

function createPeerInstance(name: string) {
  const dir = makeTempDir(`learntest-sync-${name}-`)
  const dbConn = new DatabaseConnection(path.join(dir, 'test.sqlite'))
  const db = dbConn.instance
  const settingsRepo = new SettingsRepository(db)
  const workspaceRepo = new WorkspaceRepository(db)
  const noteRepo = new NoteRepository(db)
  const credStorage = new CredentialStorage(dir)
  const ws = workspaceRepo.create({ name: `${name} Workspace` })
  const sync = new SyncService(db, settingsRepo, workspaceRepo, credStorage, {
    deviceName: name,
    preferredHost: '127.0.0.1',
    activeWorkspaceIdProvider: () => ws.id
  })
  return { dir, db, ws, noteRepo, sync }
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('Note Exporters (TXT, PDF, DOCX)', () => {
  const sampleNotes = [
    {
      title: 'Operating Systems Overview',
      content: [
        '# Kernels',
        'A **microkernel** moves drivers to user space.',
        '- Lower crash blast radius',
        '- Higher IPC overhead',
        '> Isolation beats raw speed for safety-critical systems.',
        '```c',
        'ipc_send(endpoint, msg);',
        '```'
      ].join('\n'),
      updatedAt: '2026-12-27T10:00:00.000Z'
    },
    {
      title: 'Virtual Memory',
      content: 'Page tables map virtual addresses to physical frames. '.repeat(45),
      updatedAt: '2026-12-27T11:00:00.000Z'
    }
  ]

  it('exports valid plain text (.txt) with headings and bullets', () => {
    const buf = exportNotesToTxt('Study Notes', sampleNotes)
    const text = buf.toString('utf8')
    expect(text).toContain('STUDY NOTES')
    expect(text).toContain('Operating Systems Overview')
    expect(text).toContain('microkernel')
    expect(text).toContain('ipc_send(endpoint, msg);')
  })

  it('exports a real multi-page PDF 1.4 readable by pdf-parse', async () => {
    const buf = exportNotesToPdf('Study Notes', sampleNotes)
    expect(buf.subarray(0, 8).toString('utf8')).toBe('%PDF-1.4')
    expect(buf.toString('utf8')).toContain('%%EOF')

    const parser = new PDFParse({ data: new Uint8Array(buf) })
    const parsed = await parser.getText()
    await parser.destroy()
    expect(parsed.text).toContain('Operating Systems Overview')
    expect(parsed.text).toContain('microkernel')
    expect(parsed.text).toContain('Virtual Memory')
  })

  it('exports a real OOXML DOCX archive readable by mammoth', async () => {
    const buf = exportNotesToDocx('Study Notes', sampleNotes)
    // ZIP magic bytes PK\x03\x04
    expect(buf[0]).toBe(0x50)
    expect(buf[1]).toBe(0x4b)
    const extracted = await mammoth.extractRawText({ buffer: buf })
    expect(extracted.value).toContain('Operating Systems Overview')
    expect(extracted.value).toContain('microkernel')
    expect(extracted.value).toContain('ipc_send(endpoint, msg);')
    expect(extracted.value).toContain('Virtual Memory')
  })
})

describe('Device Sync (QR + OTP Encrypted LAN Sync)', () => {
  it('generates a valid QR pairing session and parses its URI', async () => {
    const host = createPeerInstance('Laptop')
    try {
      const pairing = await host.sync.startPairing(0, '127.0.0.1')
      expect(pairing.otp).toMatch(/^\d{6}$/)
      expect(pairing.qrDataUrl.startsWith('data:image/png;base64,')).toBe(true)
      const parsed = parsePairingUri(pairing.pairingUri)
      expect(parsed.deviceId).toBe(host.sync.getStatus().deviceId)
      expect(parsed.host).toBe('127.0.0.1')
      expect(parsed.port).toBe(pairing.port)
    } finally {
      await host.sync.stop()
    }
  })

  it('rejects pairing when the shared OTP is wrong', async () => {
    const host = createPeerInstance('HostLaptop')
    const client = createPeerInstance('Phone')
    try {
      host.sync.setMode('auto')
      client.sync.setMode('auto')
      const pairing = await host.sync.startPairing(0, '127.0.0.1')
      const wrongOtp = pairing.otp === '000000' ? '111111' : '000000'

      await expect(
        client.sync.pairWithPeer(pairing.pairingUri, wrongOtp, client.ws.id)
      ).rejects.toThrow(/OTP|untrusted|Authentication/i)

      expect(host.sync.getStatus().pairedDevices).toHaveLength(0)
    } finally {
      await host.sync.stop()
      await client.sync.stop()
    }
  })

  it('pairs with correct OTP and bidirectionally syncs notes & progress in auto mode', async () => {
    const laptop = createPeerInstance('Laptop')
    const phone = createPeerInstance('Phone')
    try {
      laptop.sync.setMode('auto')
      phone.sync.setMode('auto')

      // Seed laptop note & study session
      const sharedNoteId = crypto.randomUUID()
      laptop.db
        .prepare(
          `INSERT INTO notes (id, workspace_id, title, content, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(
          sharedNoteId,
          laptop.ws.id,
          'Old Title',
          'Old Content',
          '2026-12-27T08:00:00.000Z',
          '2026-12-27T08:00:00.000Z'
        )
      laptop.db
        .prepare(
          `INSERT INTO study_sessions (id, workspace_id, started_at, ended_at, duration_seconds)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(
          'sess-laptop-1',
          laptop.ws.id,
          '2026-12-27T08:00:00.000Z',
          '2026-12-27T08:25:00.000Z',
          1500
        )

      // Seed phone with newer version of same note + a phone-only note + flashcard + quiz attempt
      phone.db
        .prepare(
          `INSERT INTO notes (id, workspace_id, title, content, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(
          sharedNoteId,
          phone.ws.id,
          'Updated on Phone',
          'Newer content from phone',
          '2026-12-27T08:00:00.000Z',
          '2026-12-27T09:00:00.000Z'
        )
      phone.db
        .prepare(
          `INSERT INTO notes (id, workspace_id, title, content, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(
          'note-phone-only',
          phone.ws.id,
          'Bus Notes',
          'Reviewed chapter 4',
          '2026-12-27T09:05:00.000Z',
          '2026-12-27T09:05:00.000Z'
        )
      phone.db
        .prepare(
          `INSERT INTO flashcards (id, workspace_id, front, back, review_count, correct_count, incorrect_count, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`
        )
        .run(
          'card-1',
          phone.ws.id,
          'What is IPC?',
          'Inter-Process Communication',
          3,
          3,
          '2026-12-27T09:00:00.000Z',
          '2026-12-27T09:00:00.000Z'
        )
      phone.db
        .prepare(
          `INSERT INTO tests (id, workspace_id, title, question_count, score, percentage, created_at, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          'quiz-1',
          phone.ws.id,
          'OS Quiz',
          10,
          9,
          90,
          '2026-12-27T09:10:00.000Z',
          '2026-12-27T09:15:00.000Z'
        )

      const pairing = await laptop.sync.startPairing(0, '127.0.0.1')
      const result = await phone.sync.pairWithPeer(pairing.pairingUri, pairing.otp, phone.ws.id)

      expect(result.queued).toBe(false)
      // Laptop should have newer note from phone + phone-only note + flashcard + quiz
      const laptopNote = laptop.noteRepo.get(sharedNoteId)
      expect(laptopNote?.title).toBe('Updated on Phone')
      expect(laptop.noteRepo.get('note-phone-only')?.title).toBe('Bus Notes')
      const laptopCards = laptop.db
        .prepare('SELECT id, review_count FROM flashcards WHERE workspace_id = ?')
        .all(laptop.ws.id) as Array<{ id: string; review_count: number }>
      expect(laptopCards).toEqual([{ id: 'card-1', review_count: 3 }])
      const laptopTests = laptop.db
        .prepare('SELECT id, score FROM tests WHERE workspace_id = ?')
        .all(laptop.ws.id) as Array<{ id: string; score: number }>
      expect(laptopTests).toEqual([{ id: 'quiz-1', score: 9 }])

      // Phone should also receive laptop's study session
      const phoneSessions = phone.db
        .prepare('SELECT id FROM study_sessions WHERE workspace_id = ?')
        .all(phone.ws.id) as Array<{ id: string }>
      expect(phoneSessions.map((s) => s.id)).toContain('sess-laptop-1')

      // Second sync is idempotent (no duplicates)
      const second = await phone.sync.syncNow(pairing.deviceId, phone.ws.id)
      expect(second.summary?.notesAdded).toBe(0)
      expect(second.summary?.sessionsAdded).toBe(0)
      expect(second.summary?.quizAttemptsAdded).toBe(0)
    } finally {
      await laptop.sync.stop()
      await phone.sync.stop()
    }
  })

  it('queues incoming changes in ask mode until approved', async () => {
    const laptop = createPeerInstance('LaptopAsk')
    const phone = createPeerInstance('PhoneAsk')
    try {
      laptop.sync.setMode('ask')
      phone.sync.setMode('ask')

      phone.db
        .prepare(
          `INSERT INTO notes (id, workspace_id, title, content, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(
          'note-pending-1',
          phone.ws.id,
          'Needs Approval',
          'Should not appear until approved',
          '2026-12-27T10:00:00.000Z',
          '2026-12-27T10:00:00.000Z'
        )

      const pairing = await laptop.sync.startPairing(0, '127.0.0.1')
      const res = await phone.sync.pairWithPeer(pairing.pairingUri, pairing.otp, phone.ws.id)
      expect(res.queued).toBe(true)

      // Must NOT be applied yet on laptop
      expect(laptop.noteRepo.get('note-pending-1')).toBeNull()
      const pending = laptop.sync.getStatus().pendingRequests
      expect(pending).toHaveLength(1)
      expect(pending[0].noteCount).toBe(1)

      // Approve applies it
      const approved = laptop.sync.approvePending(pending[0].id, laptop.ws.id)
      expect(approved.summary.notesAdded).toBe(1)
      expect(laptop.noteRepo.get('note-pending-1')?.title).toBe('Needs Approval')
      expect(laptop.sync.getStatus().pendingRequests).toHaveLength(0)
    } finally {
      await laptop.sync.stop()
      await phone.sync.stop()
    }
  })
})
