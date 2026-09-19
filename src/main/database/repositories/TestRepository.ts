import type Database from 'better-sqlite3'
import type { Test, Question, Answer, QuestionType } from '@shared/types/test'

export class TestRepository {
  constructor(private db: Database.Database) {}

  list(workspaceId: string): Test[] {
    const rows = this.db
      .prepare(
        `SELECT id, workspace_id as workspaceId, title,
                question_count as questionCount, difficulty,
                time_limit_seconds as timeLimitSeconds,
                score, percentage,
                created_at as createdAt, completed_at as completedAt
         FROM tests
         WHERE workspace_id = ?
         ORDER BY created_at DESC`
      )
      .all(workspaceId) as Test[]
    return rows
  }

  get(testId: string): { test: Test; questions: Question[] } | null {
    const test = this.db
      .prepare(
        `SELECT id, workspace_id as workspaceId, title,
                question_count as questionCount, difficulty,
                time_limit_seconds as timeLimitSeconds,
                score, percentage,
                created_at as createdAt, completed_at as completedAt
         FROM tests
         WHERE id = ?`
      )
      .get(testId) as Test | undefined

    if (!test) return null

    const rawQuestions = this.db
      .prepare(
        `SELECT id, test_id as testId, type, question,
                options_json as optionsJson, correct_answer as correctAnswer,
                explanation, difficulty, created_at as createdAt
         FROM questions
         WHERE test_id = ?
         ORDER BY rowid ASC`
      )
      .all(testId) as {
        id: string
        testId: string
        type: string
        question: string
        optionsJson: string | null
        correctAnswer: string
        explanation: string | null
        difficulty: string
        createdAt: string
      }[]

    const questions: Question[] = rawQuestions.map((q) => {
      let options: string[] = []
      if (q.optionsJson) {
        try {
          options = JSON.parse(q.optionsJson)
        } catch {}
      }
      return {
        id: q.id,
        testId: q.testId,
        type: q.type as QuestionType,
        question: q.question,
        options,
        correctAnswer: q.correctAnswer,
        explanation: q.explanation || undefined,
        difficulty: q.difficulty as 'easy' | 'medium' | 'hard',
        createdAt: q.createdAt
      }
    })

    return { test, questions }
  }

  createTest(test: Test, questions: Question[]): void {
    const insertTest = this.db.prepare(`
      INSERT INTO tests (id, workspace_id, title, question_count, difficulty, time_limit_seconds, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    const insertQuestion = this.db.prepare(`
      INSERT INTO questions (id, test_id, type, question, options_json, correct_answer, explanation, difficulty, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const tx = this.db.transaction(() => {
      insertTest.run(
        test.id,
        test.workspaceId,
        test.title,
        test.questionCount,
        test.difficulty || null,
        test.timeLimitSeconds || null,
        test.createdAt
      )

      for (const q of questions) {
        insertQuestion.run(
          q.id,
          q.testId,
          q.type,
          q.question,
          JSON.stringify(q.options),
          q.correctAnswer,
          q.explanation || null,
          q.difficulty,
          q.createdAt
        )
      }
    })

    tx()
  }

  submitAnswers(
    testId: string,
    answers: Answer[],
    score: number,
    percentage: number
  ): void {
    const insertAnswer = this.db.prepare(`
      INSERT INTO answers (id, question_id, user_answer, is_correct, response_time_ms, answered_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `)

    const updateTest = this.db.prepare(`
      UPDATE tests
      SET score = ?, percentage = ?, completed_at = ?
      WHERE id = ?
    `)

    const now = new Date().toISOString()
    const tx = this.db.transaction(() => {
      for (const a of answers) {
        insertAnswer.run(
          a.id,
          a.questionId,
          a.userAnswer,
          a.isCorrect ? 1 : 0,
          a.responseTimeMs || null,
          a.answeredAt
        )
      }
      updateTest.run(score, percentage, now, testId)
    })

    tx()
  }

  delete(testId: string): boolean {
    const res = this.db.prepare('DELETE FROM tests WHERE id = ?').run(testId)
    return res.changes > 0
  }
}
