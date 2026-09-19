import type Database from 'better-sqlite3'
import crypto from 'crypto'
import type { Conversation } from '@shared/types/chat'

export class ConversationRepository {
  constructor(private db: Database.Database) {}

  list(workspaceId: string): Conversation[] {
    const rows = this.db
      .prepare(
        `SELECT c.id, c.workspace_id as workspaceId, c.title,
                c.created_at as createdAt, c.updated_at as updatedAt,
                (SELECT content FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) as lastMessage,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) as messageCount
         FROM conversations c
         WHERE c.workspace_id = ?
         ORDER BY c.updated_at DESC`
      )
      .all(workspaceId) as Conversation[]
    return rows
  }

  get(id: string): Conversation | null {
    const row = this.db
      .prepare(
        `SELECT c.id, c.workspace_id as workspaceId, c.title,
                c.created_at as createdAt, c.updated_at as updatedAt
         FROM conversations c
         WHERE c.id = ?`
      )
      .get(id) as Conversation | undefined
    return row || null
  }

  create(workspaceId: string, title = 'New Conversation'): Conversation {
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO conversations (id, workspace_id, title, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, workspaceId, title, now, now)

    return {
      id,
      workspaceId,
      title,
      messageCount: 0,
      createdAt: now,
      updatedAt: now
    }
  }

  updateTitle(id: string, title: string): void {
    const now = new Date().toISOString()
    this.db
      .prepare(`UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?`)
      .run(title, now, id)
  }

  delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM conversations WHERE id = ?').run(id)
    return res.changes > 0
  }
}
