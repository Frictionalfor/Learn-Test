import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import path from 'path'
import os from 'os'
import fs from 'fs'
import { DatabaseConnection } from '../src/main/database/connection'
import { WorkspaceRepository } from '../src/main/database/repositories/WorkspaceRepository'
import { SourceRepository } from '../src/main/database/repositories/SourceRepository'
import { DocumentRepository } from '../src/main/database/repositories/DocumentRepository'
import { ChunkRepository } from '../src/main/database/repositories/ChunkRepository'
import { TestRepository } from '../src/main/database/repositories/TestRepository'
import { FlashcardRepository } from '../src/main/database/repositories/FlashcardRepository'
import { CredentialRepository } from '../src/main/database/repositories/CredentialRepository'
import { ProviderRepository } from '../src/main/database/repositories/ProviderRepository'
import { CredentialStorage } from '../src/main/security/credentialStorage'

describe('Database Repositories & Security', () => {
  let dbConn: DatabaseConnection
  let tempDir: string

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'learntest-test-'))
    const migrationsDir = path.resolve(__dirname, '../migrations')
    dbConn = new DatabaseConnection(':memory:', migrationsDir)
  })

  afterEach(() => {
    dbConn.close()
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('manages workspaces and calculates workspace statistics', () => {
    const repo = new WorkspaceRepository(dbConn.instance)
    const ws = repo.create({
      name: 'Biology 101',
      description: 'Cellular biology',
      color: '#10b981'
    })

    expect(ws.id).toBeDefined()
    expect(ws.name).toBe('Biology 101')

    const list = repo.list()
    expect(list.length).toBe(1)
    expect(list[0].id).toBe(ws.id)

    const stats = repo.getStats(ws.id)
    expect(stats.sourceCount).toBe(0)
    expect(stats.testCount).toBe(0)

    repo.update(ws.id, { name: 'Advanced Biology' })
    const updated = repo.get(ws.id)
    expect(updated?.name).toBe('Advanced Biology')

    expect(repo.delete(ws.id)).toBe(true)
    expect(repo.list().length).toBe(0)
  })

  it('stores documents, chunks and executes FTS5 BM25 search', () => {
    const wsRepo = new WorkspaceRepository(dbConn.instance)
    const sourceRepo = new SourceRepository(dbConn.instance)
    const docRepo = new DocumentRepository(dbConn.instance)
    const chunkRepo = new ChunkRepository(dbConn.instance)

    const ws = wsRepo.create({ name: 'CS' })
    const source = sourceRepo.create({
      id: 'src-1',
      workspaceId: ws.id,
      name: 'os_notes.txt',
      type: 'txt',
      status: 'ready'
    })

    docRepo.create({
      id: 'doc-1',
      sourceId: source.id,
      textContent: 'Operating systems manage CPU scheduling and memory management.'
    })

    chunkRepo.insertBatch([
      {
        id: 'chunk-1',
        documentId: 'doc-1',
        sourceId: source.id,
        workspaceId: ws.id,
        chunkIndex: 0,
        content: 'Operating systems manage CPU scheduling algorithms like Round Robin and FIFO.',
        createdAt: new Date().toISOString()
      },
      {
        id: 'chunk-2',
        documentId: 'doc-1',
        sourceId: source.id,
        workspaceId: ws.id,
        chunkIndex: 1,
        content: 'Virtual memory uses page tables and TLBs to map logical to physical addresses.',
        createdAt: new Date().toISOString()
      }
    ])

    // Query FTS for 'scheduling'
    const results = chunkRepo.searchFts(ws.id, 'scheduling', 5)
    expect(results.length).toBe(1)
    expect(results[0].id).toBe('chunk-1')

    // Query FTS for 'memory'
    const memResults = chunkRepo.searchFts(ws.id, 'memory', 5)
    expect(memResults.length).toBe(1)
    expect(memResults[0].id).toBe('chunk-2')
  })

  it('creates assessments, scores submissions, and evaluates answers', () => {
    const wsRepo = new WorkspaceRepository(dbConn.instance)
    const testRepo = new TestRepository(dbConn.instance)

    const ws = wsRepo.create({ name: 'Physics' })
    const now = new Date().toISOString()

    testRepo.createTest(
      {
        id: 'test-1',
        workspaceId: ws.id,
        title: 'Newtonian Mechanics',
        questionCount: 2,
        difficulty: 'medium',
        createdAt: now
      },
      [
        {
          id: 'q-1',
          testId: 'test-1',
          type: 'mcq',
          question: 'What is F equal to in Newton second law?',
          options: ['ma', 'mv', 'mgh', '0.5mv^2'],
          correctAnswer: 'ma',
          difficulty: 'medium',
          createdAt: now
        },
        {
          id: 'q-2',
          testId: 'test-1',
          type: 'mcq',
          question: 'What is the unit of force?',
          options: ['Joule', 'Newton', 'Watt', 'Pascal'],
          correctAnswer: 'Newton',
          difficulty: 'easy',
          createdAt: now
        }
      ]
    )

    const details = testRepo.get('test-1')
    expect(details).not.toBeNull()
    expect(details?.questions.length).toBe(2)

    // Submit 1 correct, 1 wrong
    testRepo.submitAnswers(
      'test-1',
      [
        {
          id: 'ans-1',
          questionId: 'q-1',
          userAnswer: 'ma',
          isCorrect: true,
          answeredAt: now
        },
        {
          id: 'ans-2',
          questionId: 'q-2',
          userAnswer: 'Joule',
          isCorrect: false,
          answeredAt: now
        }
      ],
      1,
      50
    )

    const updated = testRepo.get('test-1')
    expect(updated?.test.score).toBe(1)
    expect(updated?.test.percentage).toBe(50)
  })

  it('tracks flashcards and spaced repetition review intervals', () => {
    const wsRepo = new WorkspaceRepository(dbConn.instance)
    const cardRepo = new FlashcardRepository(dbConn.instance)
    const ws = wsRepo.create({ name: 'German' })

    const now = new Date().toISOString()
    cardRepo.create({
      id: 'card-1',
      workspaceId: ws.id,
      front: 'die Katze',
      back: 'the cat',
      reviewCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      createdAt: now,
      updatedAt: now
    })

    const afterCorrect = cardRepo.recordReview('card-1', true)
    expect(afterCorrect.correctCount).toBe(1)
    expect(afterCorrect.reviewCount).toBe(1)
    expect(afterCorrect.nextReviewAt).toBeDefined()
  })

  it('encrypts credentials and masks secrets from plaintext storage', () => {
    const credStorage = new CredentialStorage(tempDir)
    const secret = 'sk-proj-super-secret-api-key-1234'

    const encryptedRef = credStorage.encrypt(secret)
    expect(encryptedRef).not.toContain(secret)

    const decrypted = credStorage.decrypt(encryptedRef)
    expect(decrypted).toBe(secret)

    const masked = credStorage.mask(secret)
    expect(masked).toBe('sk-••••••••1234')
    expect(masked).not.toContain('super-secret')

    const credRepo = new CredentialRepository(dbConn.instance)
    const providerRepo = new ProviderRepository(dbConn.instance)
    providerRepo.upsert({
      id: 'openai',
      name: 'OpenAI',
      type: 'openai',
      enabled: true,
      isLocal: false
    })

    // Save encrypted reference
    credRepo.create({
      id: 'cred-1',
      providerId: 'openai',
      name: 'Primary Key',
      secureReference: encryptedRef,
      isDefault: true
    })

    const list = credRepo.listByProvider('openai')
    expect(list.length).toBe(1)
    expect(list[0].maskedKey).toBe('••••••••••••') // Never exposes secret in list

    const storedRef = credRepo.getSecureReference('cred-1')
    expect(storedRef).toBe(encryptedRef)
  })
})
