import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import path from 'path'
import { DatabaseConnection } from '../src/main/database/connection'
import { FlashcardRepository } from '../src/main/database/repositories/FlashcardRepository'
import { WorkspaceRepository } from '../src/main/database/repositories/WorkspaceRepository'

describe('Flashcard SM-2 Spaced Repetition', () => {
  let dbConn: DatabaseConnection
  let cardRepo: FlashcardRepository
  let wsRepo: WorkspaceRepository

  beforeEach(() => {
    const migrationsDir = path.resolve(__dirname, '../migrations')
    dbConn = new DatabaseConnection(':memory:', migrationsDir)
    cardRepo = new FlashcardRepository(dbConn.instance)
    wsRepo = new WorkspaceRepository(dbConn.instance)
  })

  afterEach(() => {
    dbConn.close()
  })

  it('calculates advancing review dates on consecutive correct reviews and resets on incorrect', () => {
    const ws = wsRepo.create({ name: 'Flashcard WS' })
    const cardId = 'card-sm2-1'
    const now = new Date().toISOString()

    cardRepo.create({
      id: cardId,
      workspaceId: ws.id,
      front: 'What is photosynthesis?',
      back: 'Process by which plants convert light into chemical energy',
      difficulty: 'medium',
      reviewCount: 0,
      correctCount: 0,
      incorrectCount: 0,
      nextReviewAt: null,
      createdAt: now,
      updatedAt: now
    })

    // First correct review: streak = 1 -> 1 day interval
    const r1 = cardRepo.recordReview(cardId, true)
    expect(r1.correctCount).toBe(1)
    expect(r1.reviewCount).toBe(1)
    const t1 = new Date(r1.nextReviewAt!).getTime() - Date.now()
    expect(Math.round(t1 / 86400000)).toBe(1)

    // Second correct review: streak = 2 -> 3 days interval
    const r2 = cardRepo.recordReview(cardId, true)
    expect(r2.correctCount).toBe(2)
    const t2 = new Date(r2.nextReviewAt!).getTime() - Date.now()
    expect(Math.round(t2 / 86400000)).toBe(3)

    // Third correct review: streak = 3 -> 7 days interval
    const r3 = cardRepo.recordReview(cardId, true)
    expect(r3.correctCount).toBe(3)
    const t3 = new Date(r3.nextReviewAt!).getTime() - Date.now()
    expect(Math.round(t3 / 86400000)).toBe(7)

    // Incorrect review: resets to 1 day interval
    const r4 = cardRepo.recordReview(cardId, false)
    expect(r4.incorrectCount).toBe(1)
    const t4 = new Date(r4.nextReviewAt!).getTime() - Date.now()
    expect(Math.round(t4 / 86400000)).toBe(1)
  })
})
