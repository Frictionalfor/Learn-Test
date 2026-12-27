import type Database from 'better-sqlite3'
import crypto from 'crypto'
import type {
  CreateTroubleshootingCaseDTO,
  TroubleshootingCase,
  UpdateTroubleshootingCaseDTO
} from '@shared/types/troubleshooting'
import { createAppError } from '@shared/types/error'

export class TroubleshootingRepository {
  constructor(private db: Database.Database) {}

  list(workspaceId: string): TroubleshootingCase[] {
    return this.db
      .prepare(
        `SELECT id, workspace_id as workspaceId, title, problem,
                expected_behavior as expectedBehavior,
                observed_behavior as observedBehavior,
                analysis, model_id as modelId, status, outcome,
                created_at as createdAt, updated_at as updatedAt
         FROM troubleshooting_cases
         WHERE workspace_id = ?
         ORDER BY updated_at DESC`
      )
      .all(workspaceId) as TroubleshootingCase[]
  }

  get(id: string): TroubleshootingCase | null {
    const row = this.db
      .prepare(
        `SELECT id, workspace_id as workspaceId, title, problem,
                expected_behavior as expectedBehavior,
                observed_behavior as observedBehavior,
                analysis, model_id as modelId, status, outcome,
                created_at as createdAt, updated_at as updatedAt
         FROM troubleshooting_cases
         WHERE id = ?`
      )
      .get(id) as TroubleshootingCase | undefined
    return row || null
  }

  create(dto: CreateTroubleshootingCaseDTO): TroubleshootingCase {
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    const record: TroubleshootingCase = {
      id,
      workspaceId: dto.workspaceId,
      title: dto.title,
      problem: dto.problem,
      expectedBehavior: dto.expectedBehavior || '',
      observedBehavior: dto.observedBehavior || '',
      analysis: '',
      modelId: null,
      status: 'open',
      outcome: '',
      createdAt: now,
      updatedAt: now
    }

    this.db
      .prepare(
        `INSERT INTO troubleshooting_cases
         (id, workspace_id, title, problem, expected_behavior, observed_behavior,
          analysis, model_id, status, outcome, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        record.id,
        record.workspaceId,
        record.title,
        record.problem,
        record.expectedBehavior,
        record.observedBehavior,
        record.analysis,
        record.modelId,
        record.status,
        record.outcome,
        record.createdAt,
        record.updatedAt
      )
    return record
  }

  updateAnalysis(id: string, analysis: string, modelId: string): TroubleshootingCase {
    const existing = this.get(id)
    if (!existing) throw createAppError('DATABASE', `Troubleshooting case ${id} not found`)

    const now = new Date().toISOString()
    this.db
      .prepare(
        `UPDATE troubleshooting_cases
         SET analysis = ?, model_id = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(analysis, modelId, now, id)
    return { ...existing, analysis, modelId, updatedAt: now }
  }

  update(id: string, dto: UpdateTroubleshootingCaseDTO): TroubleshootingCase {
    const existing = this.get(id)
    if (!existing) throw createAppError('DATABASE', `Troubleshooting case ${id} not found`)

    const status = dto.status ?? existing.status
    const outcome = dto.outcome ?? existing.outcome
    const now = new Date().toISOString()
    this.db
      .prepare(
        `UPDATE troubleshooting_cases
         SET status = ?, outcome = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(status, outcome, now, id)
    return { ...existing, status, outcome, updatedAt: now }
  }

  delete(id: string): boolean {
    const result = this.db.prepare('DELETE FROM troubleshooting_cases WHERE id = ?').run(id)
    return result.changes > 0
  }
}
