import type Database from 'better-sqlite3'
import type { Source, SourceStatus } from '@shared/types/source'

export class SourceRepository {
  constructor(private db: Database.Database) {}

  list(workspaceId: string): Source[] {
    const rows = this.db
      .prepare(
        `SELECT s.id, s.workspace_id as workspaceId, s.name, s.type,
                s.original_path as originalPath, s.stored_path as storedPath,
                s.mime_type as mimeType, s.file_size as fileSize,
                s.status, s.error_message as errorMessage,
                s.created_at as createdAt, s.updated_at as updatedAt,
                (SELECT COUNT(*) FROM document_chunks dc WHERE dc.source_id = s.id) as chunkCount
         FROM sources s
         WHERE s.workspace_id = ?
         ORDER BY s.created_at DESC`
      )
      .all(workspaceId) as Source[]
    return rows
  }

  get(id: string): Source | null {
    const row = this.db
      .prepare(
        `SELECT s.id, s.workspace_id as workspaceId, s.name, s.type,
                s.original_path as originalPath, s.stored_path as storedPath,
                s.mime_type as mimeType, s.file_size as fileSize,
                s.status, s.error_message as errorMessage,
                s.created_at as createdAt, s.updated_at as updatedAt,
                (SELECT COUNT(*) FROM document_chunks dc WHERE dc.source_id = s.id) as chunkCount
         FROM sources s
         WHERE s.id = ?`
      )
      .get(id) as Source | undefined
    return row || null
  }

  create(source: Omit<Source, 'createdAt' | 'updatedAt' | 'chunkCount'>): Source {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO sources (id, workspace_id, name, type, original_path, stored_path, mime_type, file_size, status, error_message, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        source.id,
        source.workspaceId,
        source.name,
        source.type,
        source.originalPath || null,
        source.storedPath || null,
        source.mimeType || null,
        source.fileSize || null,
        source.status,
        source.errorMessage || null,
        now,
        now
      )

    return {
      ...source,
      chunkCount: 0,
      createdAt: now,
      updatedAt: now
    }
  }

  updateStatus(id: string, status: SourceStatus, errorMessage?: string | null): void {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `UPDATE sources
         SET status = ?, error_message = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(status, errorMessage || null, now, id)
  }

  delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM sources WHERE id = ?').run(id)
    return res.changes > 0
  }
}
