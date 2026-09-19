import type Database from 'better-sqlite3'
import crypto from 'crypto'
import type { WorkspaceAnalytics, WeakTopicItem } from '@shared/types/analytics'

export class AnalyticsService {
  constructor(private db: Database.Database) {}

  recordSession(workspaceId: string, durationSeconds: number): void {
    const id = crypto.randomUUID()
    const now = new Date()
    const started = new Date(now.getTime() - durationSeconds * 1000).toISOString()
    const ended = now.toISOString()

    this.db
      .prepare(
        `INSERT INTO study_sessions (id, workspace_id, started_at, ended_at, duration_seconds)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, workspaceId, started, ended, durationSeconds)
  }

  getWorkspaceAnalytics(workspaceId: string): WorkspaceAnalytics {
    // 1. Total study time in seconds
    const timeRow = this.db
      .prepare(
        `SELECT COALESCE(SUM(duration_seconds), 0) as totalSeconds
         FROM study_sessions
         WHERE workspace_id = ?`
      )
      .get(workspaceId) as { totalSeconds: number }

    const totalStudyTimeMinutes = Math.round(timeRow.totalSeconds / 60)

    // 2. Tests completed & average score
    const testRow = this.db
      .prepare(
        `SELECT COUNT(*) as testCount,
                COALESCE(AVG(percentage), 0) as avgPercentage
         FROM tests
         WHERE workspace_id = ? AND completed_at IS NOT NULL`
      )
      .get(workspaceId) as { testCount: number; avgPercentage: number }

    // 3. Questions answered total
    const qCountRow = this.db
      .prepare(
        `SELECT COUNT(*) as answeredCount
         FROM answers a
         JOIN questions q ON a.question_id = q.id
         JOIN tests t ON q.test_id = t.id
         WHERE t.workspace_id = ?`
      )
      .get(workspaceId) as { answeredCount: number }

    // 4. Accuracy by difficulty
    const diffRows = this.db
      .prepare(
        `SELECT q.difficulty,
                COUNT(*) as total,
                SUM(CASE WHEN a.is_correct = 1 THEN 1 ELSE 0 END) as correct
         FROM answers a
         JOIN questions q ON a.question_id = q.id
         JOIN tests t ON q.test_id = t.id
         WHERE t.workspace_id = ?
         GROUP BY q.difficulty`
      )
      .all(workspaceId) as { difficulty: string; total: number; correct: number }[]

    const accuracyByDifficulty = {
      easy: 100,
      medium: 100,
      hard: 100
    }

    for (const r of diffRows) {
      const pct = r.total > 0 ? Math.round((r.correct / r.total) * 100) : 100
      if (r.difficulty === 'easy') accuracyByDifficulty.easy = pct
      else if (r.difficulty === 'medium') accuracyByDifficulty.medium = pct
      else if (r.difficulty === 'hard') accuracyByDifficulty.hard = pct
    }

    // 5. Flashcards reviewed & retention rate
    const flashRow = this.db
      .prepare(
        `SELECT COALESCE(SUM(review_count), 0) as totalReviews,
                COALESCE(SUM(correct_count), 0) as totalCorrect
         FROM flashcards
         WHERE workspace_id = ?`
      )
      .get(workspaceId) as { totalReviews: number; totalCorrect: number }

    const retentionRatePercentage =
      flashRow.totalReviews > 0
        ? Math.round((flashRow.totalCorrect / flashRow.totalReviews) * 100)
        : 0

    // 6. Weak Topics Engine (Mistakes analysis)
    const mistakeRows = this.db
      .prepare(
        `SELECT q.question, q.correct_answer as correctAnswer,
                a.user_answer as userAnswer, q.explanation, q.difficulty
         FROM answers a
         JOIN questions q ON a.question_id = q.id
         JOIN tests t ON q.test_id = t.id
         WHERE t.workspace_id = ? AND a.is_correct = 0
         ORDER BY a.answered_at DESC
         LIMIT 6`
      )
      .all(workspaceId) as WeakTopicItem[]

    return {
      workspaceId,
      totalStudyTimeMinutes,
      testsCompleted: testRow.testCount,
      averageScorePercentage: Math.round(testRow.avgPercentage),
      questionsAnswered: qCountRow.answeredCount,
      flashcardsReviewed: flashRow.totalReviews,
      retentionRatePercentage,
      accuracyByDifficulty,
      weakAreas: mistakeRows
    }
  }
}
