import type Database from 'better-sqlite3'
import crypto from 'crypto'
import type {
  Workspace,
  WorkspaceStats,
  WorkspaceModelSettings,
  CreateWorkspaceDTO,
  UpdateWorkspaceDTO
} from '@shared/types/workspace'
import { createAppError } from '@shared/types/error'

export class WorkspaceRepository {
  constructor(private db: Database.Database) {}

  list(): Workspace[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, description, icon, color,
                created_at as createdAt, updated_at as updatedAt, archived_at as archivedAt
         FROM workspaces
         WHERE archived_at IS NULL
         ORDER BY updated_at DESC`
      )
      .all() as Workspace[]
    return rows
  }

  get(id: string): Workspace | null {
    const row = this.db
      .prepare(
        `SELECT id, name, description, icon, color,
                created_at as createdAt, updated_at as updatedAt, archived_at as archivedAt
         FROM workspaces
         WHERE id = ?`
      )
      .get(id) as Workspace | undefined
    return row || null
  }

  create(dto: CreateWorkspaceDTO): Workspace {
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO workspaces (id, name, description, icon, color, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        dto.name,
        dto.description || null,
        dto.icon || 'folder',
        dto.color || '#3b82f6',
        now,
        now
      )

    return {
      id,
      name: dto.name,
      description: dto.description || null,
      icon: dto.icon || 'folder',
      color: dto.color || '#3b82f6',
      createdAt: now,
      updatedAt: now,
      archivedAt: null
    }
  }

  update(id: string, dto: UpdateWorkspaceDTO): Workspace {
    const existing = this.get(id)
    if (!existing) {
      throw createAppError('DATABASE', `Workspace ${id} not found`)
    }

    const now = new Date().toISOString()
    const name = dto.name !== undefined ? dto.name : existing.name
    const description =
      dto.description !== undefined ? dto.description : existing.description
    const icon = dto.icon !== undefined ? dto.icon : existing.icon
    const color = dto.color !== undefined ? dto.color : existing.color

    this.db
      .prepare(
        `UPDATE workspaces
         SET name = ?, description = ?, icon = ?, color = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(name, description, icon, color, now, id)

    return {
      ...existing,
      name,
      description,
      icon,
      color,
      updatedAt: now
    }
  }

  archive(id: string): Workspace {
    const existing = this.get(id)
    if (!existing) {
      throw createAppError('DATABASE', `Workspace ${id} not found`)
    }
    const now = new Date().toISOString()
    this.db
      .prepare('UPDATE workspaces SET archived_at = ?, updated_at = ? WHERE id = ?')
      .run(now, now, id)
    return { ...existing, archivedAt: now, updatedAt: now }
  }

  restore(id: string): Workspace {
    const existing = this.get(id)
    if (!existing) {
      throw createAppError('DATABASE', `Workspace ${id} not found`)
    }
    const now = new Date().toISOString()
    this.db
      .prepare('UPDATE workspaces SET archived_at = NULL, updated_at = ? WHERE id = ?')
      .run(now, id)
    return { ...existing, archivedAt: null, updatedAt: now }
  }

  listArchived(): Workspace[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, description, icon, color,
                created_at as createdAt, updated_at as updatedAt, archived_at as archivedAt
         FROM workspaces
         WHERE archived_at IS NOT NULL
         ORDER BY updated_at DESC`
      )
      .all() as Workspace[]
    return rows
  }

  delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM workspaces WHERE id = ?').run(id)
    return res.changes > 0
  }

  getStats(id: string): WorkspaceStats {
    const sourceCount = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM sources WHERE workspace_id = ?')
        .get(id) as { c: number }
    ).c
    const conversationCount = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM conversations WHERE workspace_id = ?')
        .get(id) as { c: number }
    ).c
    const messageCount = (
      this.db
        .prepare(
          `SELECT COUNT(*) as c FROM messages m
           JOIN conversations conv ON m.conversation_id = conv.id
           WHERE conv.workspace_id = ?`
        )
        .get(id) as { c: number }
    ).c
    const testCount = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM tests WHERE workspace_id = ?')
        .get(id) as { c: number }
    ).c
    const flashcardCount = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM flashcards WHERE workspace_id = ?')
        .get(id) as { c: number }
    ).c
    const noteCount = (
      this.db
        .prepare('SELECT COUNT(*) as c FROM notes WHERE workspace_id = ?')
        .get(id) as { c: number }
    ).c

    return {
      sourceCount,
      conversationCount,
      messageCount,
      testCount,
      flashcardCount,
      noteCount
    }
  }

  getModelSettings(workspaceId: string): WorkspaceModelSettings | null {
    const row = this.db
      .prepare(
        `SELECT workspace_id as workspaceId,
                chat_model_id as chatModelId,
                summary_model_id as summaryModelId,
                quiz_model_id as quizModelId,
                embedding_model_id as embeddingModelId,
                updated_at as updatedAt
         FROM workspace_model_settings
         WHERE workspace_id = ?`
      )
      .get(workspaceId) as WorkspaceModelSettings | undefined
    return row || null
  }

  updateModelSettings(settings: WorkspaceModelSettings): WorkspaceModelSettings {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO workspace_model_settings
           (workspace_id, chat_model_id, summary_model_id, quiz_model_id, embedding_model_id, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(workspace_id) DO UPDATE SET
           chat_model_id = excluded.chat_model_id,
           summary_model_id = excluded.summary_model_id,
           quiz_model_id = excluded.quiz_model_id,
           embedding_model_id = excluded.embedding_model_id,
           updated_at = excluded.updated_at`
      )
      .run(
        settings.workspaceId,
        settings.chatModelId || null,
        settings.summaryModelId || null,
        settings.quizModelId || null,
        settings.embeddingModelId || null,
        now
      )

    return { ...settings, updatedAt: now }
  }
}
