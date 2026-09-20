import type Database from 'better-sqlite3'
import type { Flashcard } from '@shared/types/flashcard'
import { createAppError } from '@shared/types/error'

export class FlashcardRepository {
  constructor(private db: Database.Database) {}

  list(workspaceId: string): Flashcard[] {
    const rows = this.db
      .prepare(
        `SELECT id, workspace_id as workspaceId, front, back, difficulty,
                review_count as reviewCount, correct_count as correctCount,
                incorrect_count as incorrectCount, next_review_at as nextReviewAt,
                created_at as createdAt, updated_at as updatedAt
         FROM flashcards
         WHERE workspace_id = ?
         ORDER BY updated_at DESC`
      )
      .all(workspaceId) as Flashcard[]
    return rows
  }

  get(id: string): Flashcard | null {
    const row = this.db
      .prepare(
        `SELECT id, workspace_id as workspaceId, front, back, difficulty,
                review_count as reviewCount, correct_count as correctCount,
                incorrect_count as incorrectCount, next_review_at as nextReviewAt,
                created_at as createdAt, updated_at as updatedAt
         FROM flashcards
         WHERE id = ?`
      )
      .get(id) as Flashcard | undefined
    return row || null
  }

  create(f: Flashcard): void {
    this.db
      .prepare(
        `INSERT INTO flashcards
           (id, workspace_id, front, back, difficulty, review_count, correct_count, incorrect_count, next_review_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        f.id,
        f.workspaceId,
        f.front,
        f.back,
        f.difficulty || null,
        f.reviewCount ?? 0,
        f.correctCount ?? 0,
        f.incorrectCount ?? 0,
        f.nextReviewAt || null,
        f.createdAt,
        f.updatedAt
      )
  }

  createBatch(flashcards: Flashcard[]): void {
    if (flashcards.length === 0) return
    const stmt = this.db.prepare(`
      INSERT INTO flashcards
        (id, workspace_id, front, back, difficulty, review_count, correct_count, incorrect_count, next_review_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const tx = this.db.transaction((items: Flashcard[]) => {
      for (const f of items) {
        stmt.run(
          f.id,
          f.workspaceId,
          f.front,
          f.back,
          f.difficulty || null,
          f.reviewCount ?? 0,
          f.correctCount ?? 0,
          f.incorrectCount ?? 0,
          f.nextReviewAt || null,
          f.createdAt,
          f.updatedAt
        )
      }
    })
    tx(flashcards)
  }

  recordReview(id: string, isCorrect: boolean): Flashcard {
    const existing = this.get(id)
    if (!existing) {
      throw createAppError('DATABASE', `Flashcard ${id} not found`)
    }

    const now = new Date().toISOString()
    const reviewCount = existing.reviewCount + 1
    const correctCount = existing.correctCount + (isCorrect ? 1 : 0)
    const incorrectCount = existing.incorrectCount + (isCorrect ? 0 : 1)

    // SM-2 modified spaced repetition interval schedule
    let daysToAdd = 1
    if (isCorrect) {
      const successfulStreak = correctCount - incorrectCount
      if (successfulStreak <= 1) {
        daysToAdd = 1
      } else if (successfulStreak === 2) {
        daysToAdd = 3
      } else if (successfulStreak === 3) {
        daysToAdd = 7
      } else {
        daysToAdd = Math.min(60, Math.round(7 * Math.pow(1.8, successfulStreak - 3)))
      }
    } else {
      daysToAdd = 1
    }
    const nextReview = new Date(Date.now() + daysToAdd * 86400000).toISOString()

    this.db
      .prepare(
        `UPDATE flashcards
         SET review_count = ?, correct_count = ?, incorrect_count = ?,
             next_review_at = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(reviewCount, correctCount, incorrectCount, nextReview, now, id)

    return {
      ...existing,
      reviewCount,
      correctCount,
      incorrectCount,
      nextReviewAt: nextReview,
      updatedAt: now
    }
  }

  delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM flashcards WHERE id = ?').run(id)
    return res.changes > 0
  }
}
