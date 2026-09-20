import type Database from 'better-sqlite3'
import type { Document } from '@shared/types/source'

export class DocumentRepository {
  constructor(private db: Database.Database) {}

  create(doc: {
    id: string
    sourceId: string
    title?: string | null
    textContent: string
    pageCount?: number | null
  }): Document {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO documents (id, source_id, title, text_content, page_count, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(doc.id, doc.sourceId, doc.title || null, doc.textContent, doc.pageCount || null, now, now)

    return {
      id: doc.id,
      sourceId: doc.sourceId,
      title: doc.title || null,
      textContent: doc.textContent,
      pageCount: doc.pageCount || null,
      createdAt: now,
      updatedAt: now
    }
  }

  getBySourceId(sourceId: string): Document | null {
    const row = this.db
      .prepare(
        `SELECT id, source_id as sourceId, title, text_content as textContent,
                page_count as pageCount, created_at as createdAt, updated_at as updatedAt
         FROM documents
         WHERE source_id = ?`
      )
      .get(sourceId) as Document | undefined
    return row || null
  }

  deleteBySourceId(sourceId: string): void {
    this.db.prepare('DELETE FROM documents WHERE source_id = ?').run(sourceId)
  }
}

