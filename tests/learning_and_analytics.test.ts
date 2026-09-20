import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { DatabaseConnection } from '../src/main/database/connection'
import { WorkspaceRepository } from '../src/main/database/repositories/WorkspaceRepository'
import { SourceRepository } from '../src/main/database/repositories/SourceRepository'
import { NoteRepository } from '../src/main/database/repositories/NoteRepository'
import { FlashcardRepository } from '../src/main/database/repositories/FlashcardRepository'
import { TestRepository } from '../src/main/database/repositories/TestRepository'
import { AnalyticsService } from '../src/main/services/AnalyticsService'
import { SearchService } from '../src/main/services/SearchService'
import { ExportService } from '../src/main/services/ExportService'
import { DocxParser } from '../src/main/rag/parsers/DocxParser'
import path from 'path'
import crypto from 'crypto'

describe('Services: Analytics, Search, Export & DocxParser', () => {
  let dbConn: DatabaseConnection
  let wsRepo: WorkspaceRepository
  let srcRepo: SourceRepository
  let noteRepo: NoteRepository
  let flashRepo: FlashcardRepository
  let testRepo: TestRepository
  let analyticsService: AnalyticsService
  let searchService: SearchService
  let exportService: ExportService

  beforeEach(() => {
    const migrationsDir = path.resolve(__dirname, '../migrations')
    dbConn = new DatabaseConnection(':memory:', migrationsDir)
    const db = dbConn.instance

    wsRepo = new WorkspaceRepository(db)
    srcRepo = new SourceRepository(db)
    noteRepo = new NoteRepository(db)
    flashRepo = new FlashcardRepository(db)
    testRepo = new TestRepository(db)

    analyticsService = new AnalyticsService(db)
    searchService = new SearchService(db)
    exportService = new ExportService(wsRepo, srcRepo, noteRepo, flashRepo, testRepo)
  })

  afterEach(() => {
    dbConn.close()
  })

  it('records study sessions and computes workspace analytics accurately', () => {
    const ws = wsRepo.create({ name: 'Analytics Workspace' })

    // 1. Record 2 study sessions (300s + 600s = 900s)
    analyticsService.recordSession(ws.id, 300)
    analyticsService.recordSession(ws.id, 600)

    // 2. Add flashcards: 2 mastered, 1 learning
    const now = new Date().toISOString()
    flashRepo.create({
      id: crypto.randomUUID(),
      workspaceId: ws.id,
      front: 'Front 1',
      back: 'Back 1',
      intervalDays: 7,
      easeFactor: 2.5,
      repetitions: 3,
      createdAt: now,
      updatedAt: now
    })
    flashRepo.create({
      id: crypto.randomUUID(),
      workspaceId: ws.id,
      front: 'Front 2',
      back: 'Back 2',
      intervalDays: 1,
      easeFactor: 2.1,
      repetitions: 1,
      createdAt: now,
      updatedAt: now
    })

    // 3. Insert a completed test with questions and answers to evaluate accuracy
    const testId = crypto.randomUUID()
    const q1Id = crypto.randomUUID()
    const q2Id = crypto.randomUUID()

    testRepo.createTest(
      {
        id: testId,
        workspaceId: ws.id,
        title: 'Neural Networks Quiz',
        difficulty: 'medium',
        questionCount: 2,
        createdAt: now
      },
      [
        {
          id: q1Id,
          testId,
          type: 'mcq',
          question: 'What is backpropagation?',
          options: ['An optimization method', 'A coffee brand'],
          correctAnswer: 'An optimization method',
          explanation: 'Gradient computation algorithm',
          difficulty: 'medium',
          createdAt: now
        },
        {
          id: q2Id,
          testId,
          type: 'mcq',
          question: 'What is dropout?',
          options: ['A regularization technique', 'A sleep schedule'],
          correctAnswer: 'A regularization technique',
          explanation: 'Prevents overfitting',
          difficulty: 'hard',
          createdAt: now
        }
      ]
    )

    testRepo.submitAnswers(
      testId,
      [
        {
          id: crypto.randomUUID(),
          questionId: q1Id,
          userAnswer: 'An optimization method',
          isCorrect: true,
          answeredAt: now
        },
        {
          id: crypto.randomUUID(),
          questionId: q2Id,
          userAnswer: 'A sleep schedule',
          isCorrect: false,
          answeredAt: now
        }
      ],
      1,
      50
    )

    const analytics = analyticsService.getWorkspaceAnalytics(ws.id)

    expect(analytics.totalStudyTimeMinutes).toBe(15) // 900 seconds = 15 minutes
    expect(analytics.testsCompleted).toBe(1)
    expect(analytics.averageScorePercentage).toBe(50)
    expect(analytics.questionsAnswered).toBe(2)
    expect(analytics.accuracyByDifficulty.medium).toBe(100)
    expect(analytics.accuracyByDifficulty.hard).toBe(0)
    expect(analytics.weakAreas.length).toBe(1)
    expect(analytics.weakAreas[0].question).toBe('What is dropout?')
    expect(analytics.weakAreas[0].correctAnswer).toBe('A regularization technique')
  })

  it('performs cross-entity global search across sources, notes, flashcards, and tests', () => {
    const ws = wsRepo.create({ name: 'Search Workspace' })
    const now = new Date().toISOString()

    srcRepo.create({
      id: crypto.randomUUID(),
      workspaceId: ws.id,
      name: 'Quantum_Mechanics_Notes.pdf',
      type: 'pdf',
      status: 'ready'
    })

    noteRepo.create({
      id: crypto.randomUUID(),
      workspaceId: ws.id,
      title: 'Quantum Entanglement Summary',
      content: 'Entanglement implies instantaneous state correlation regardless of distance.',
      createdAt: now,
      updatedAt: now
    })

    flashRepo.create({
      id: crypto.randomUUID(),
      workspaceId: ws.id,
      front: 'Define Quantum Superposition',
      back: 'A principle of quantum mechanics where a system exists in multiple states.',
      createdAt: now,
      updatedAt: now
    })

    const results = searchService.globalSearch(ws.id, 'Quantum')

    expect(results.length).toBeGreaterThanOrEqual(3)
    const types = results.map((r) => r.type)
    expect(types).toContain('source')
    expect(types).toContain('note')
    expect(types).toContain('flashcard')
  })

  it('exports workspace to JSON backup and notes to formatted Markdown', () => {
    const ws = wsRepo.create({ name: 'Export Workspace', description: 'Testing backup export' })
    const now = new Date().toISOString()

    noteRepo.create({
      id: crypto.randomUUID(),
      workspaceId: ws.id,
      title: 'Calculus Fundamental Theorem',
      content: 'Part 1 relates antiderivatives to definite integrals.',
      createdAt: now,
      updatedAt: now
    })

    // 1. Export workspace JSON
    const jsonExport = exportService.exportWorkspace(ws.id)
    expect(jsonExport.filename).toContain('export_workspace')
    expect(jsonExport.filename.endsWith('.json')).toBe(true)

    const parsed = JSON.parse(jsonExport.json)
    expect(parsed.workspace.name).toBe('Export Workspace')
    expect(parsed.notes.length).toBe(1)
    expect(parsed.notes[0].title).toBe('Calculus Fundamental Theorem')

    // 2. Export notes Markdown
    const mdExport = exportService.exportNotesMarkdown(ws.id)
    expect(mdExport.filename.endsWith('.md')).toBe(true)
    expect(mdExport.markdown).toContain('# Export Workspace — Study Notes Compilation')
    expect(mdExport.markdown).toContain('## Calculus Fundamental Theorem')
    expect(mdExport.markdown).toContain('Part 1 relates antiderivatives to definite integrals.')
  })

  it('verifies DocxParser capabilities', () => {
    const parser = new DocxParser()
    expect(
      parser.supports(
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'docx'
      )
    ).toBe(true)
    expect(parser.supports('text/plain', 'txt')).toBe(false)
  })
})
