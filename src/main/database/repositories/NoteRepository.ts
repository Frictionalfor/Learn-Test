import type Database from 'better-sqlite3'
import type { Note } from '@shared/types/note'
import { createAppError } from '@shared/types/error'

export class NoteRepository {
  constructor(private db: Database.Database) {}

  list(workspaceId: string): Note[] {
    const rows = this.db
      .prepare(
        `SELECT id, workspace_id as workspaceId, title, content,
                created_at as createdAt, updated_at as updatedAt
         FROM notes
         WHERE workspace_id = ?
         ORDER BY updated_at DESC`
      )
      .all(workspaceId) as Note[]
    return rows
  }

  get(id: string): Note | null {
    const row = this.db
      .prepare(
        `SELECT id, workspace_id as workspaceId, title, content,
                created_at as createdAt, updated_at as updatedAt
         FROM notes
         WHERE id = ?`
      )
      .get(id) as Note | undefined
    return row || null
  }

  create(note: Note): void {
    this.db
      .prepare(
        `INSERT INTO notes (id, workspace_id, title, content, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(note.id, note.workspaceId, note.title, note.content, note.createdAt, note.updatedAt)
  }

  update(id: string, title?: string, content?: string): Note {
    const existing = this.get(id)
    if (!existing) throw createAppError('DATABASE', `Note ${id} not found`)

    const now = new Date().toISOString()
    const newTitle = title !== undefined ? title : existing.title
    const newContent = content !== undefined ? content : existing.content

    this.db
      .prepare(`UPDATE notes SET title = ?, content = ?, updated_at = ? WHERE id = ?`)
      .run(newTitle, newContent, now, id)

    return { ...existing, title: newTitle, content: newContent, updatedAt: now }
  }

  delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM notes WHERE id = ?').run(id)
    return res.changes > 0
  }
}
