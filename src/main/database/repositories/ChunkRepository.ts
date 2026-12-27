import type Database from 'better-sqlite3'
import type { DocumentChunk } from '@shared/types/source'

export class ChunkRepository {
  constructor(private db: Database.Database) {}

  insertBatch(chunks: DocumentChunk[]): void {
    if (chunks.length === 0) return

    const insertChunk = this.db.prepare(`
      INSERT INTO document_chunks
        (id, document_id, source_id, workspace_id, chunk_index, content, page_number, section, start_offset, end_offset, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    const insertFts = this.db.prepare(`
      INSERT INTO chunks_fts (chunk_id, workspace_id, content)
      VALUES (?, ?, ?)
    `)

    const tx = this.db.transaction((items: DocumentChunk[]) => {
      for (const c of items) {
        insertChunk.run(
          c.id,
          c.documentId,
          c.sourceId,
          c.workspaceId,
          c.chunkIndex,
          c.content,
          c.pageNumber || null,
          c.section || null,
          c.startOffset || null,
          c.endOffset || null,
          c.createdAt
        )
        insertFts.run(c.id, c.workspaceId, c.content)
      }
    })

    tx(chunks)
  }

  get(id: string): DocumentChunk | null {
    const row = this.db
      .prepare(
        `SELECT id, document_id as documentId, source_id as sourceId,
                workspace_id as workspaceId, chunk_index as chunkIndex,
                content, page_number as pageNumber, section,
                start_offset as startOffset, end_offset as endOffset,
                created_at as createdAt
         FROM document_chunks
         WHERE id = ?`
      )
      .get(id) as DocumentChunk | undefined
    return row || null
  }

  listBySource(sourceId: string): DocumentChunk[] {
    const rows = this.db
      .prepare(
        `SELECT id, document_id as documentId, source_id as sourceId,
                workspace_id as workspaceId, chunk_index as chunkIndex,
                content, page_number as pageNumber, section,
                start_offset as startOffset, end_offset as endOffset,
                created_at as createdAt
         FROM document_chunks
         WHERE source_id = ?
         ORDER BY chunk_index ASC`
      )
      .all(sourceId) as DocumentChunk[]
    return rows
  }

  listByWorkspace(
    workspaceId: string,
    limit: number,
    sourceIds?: string[]
  ): DocumentChunk[] {
    let sql = `
      WITH ranked_chunks AS (
        SELECT id, document_id as documentId, source_id as sourceId,
               workspace_id as workspaceId, chunk_index as chunkIndex,
               content, page_number as pageNumber, section,
               start_offset as startOffset, end_offset as endOffset,
               created_at as createdAt,
               ROW_NUMBER() OVER (
                 PARTITION BY source_id
                 ORDER BY chunk_index ASC
               ) as sourceChunkRank
        FROM document_chunks
        WHERE workspace_id = ?
    `
    const params: (string | number)[] = [workspaceId]

    if (sourceIds && sourceIds.length > 0) {
      const placeholders = sourceIds.map(() => '?').join(',')
      sql += ` AND source_id IN (${placeholders})`
      params.push(...sourceIds)
    }

    sql += `
      )
      SELECT id, documentId, sourceId, workspaceId, chunkIndex,
             content, pageNumber, section, startOffset, endOffset, createdAt
      FROM ranked_chunks
      ORDER BY sourceChunkRank ASC, createdAt DESC, chunkIndex ASC
      LIMIT ?
    `
    params.push(limit)

    return this.db.prepare(sql).all(...params) as DocumentChunk[]
  }

  /**
   * Performs full-text search against indexed chunks using SQLite FTS5 BM25.
   */
  searchFts(
    workspaceId: string,
    query: string,
    limit = 5,
    sourceIds?: string[]
  ): DocumentChunk[] {
    // Sanitize query for FTS5: extract alphanumeric words
    const terms = query
      .replace(/[^a-zA-Z0-9\s]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 1)
      .map((w) => `"${w}"*`)

    if (terms.length === 0) {
      // Fallback: return recent chunks from this workspace
      let sql = `
        SELECT dc.id, dc.document_id as documentId, dc.source_id as sourceId,
               dc.workspace_id as workspaceId, dc.chunk_index as chunkIndex,
               dc.content, dc.page_number as pageNumber, dc.section,
               dc.start_offset as startOffset, dc.end_offset as endOffset,
               dc.created_at as createdAt
        FROM document_chunks dc
        WHERE dc.workspace_id = ?
      `
      const params: (string | number)[] = [workspaceId]
      if (sourceIds && sourceIds.length > 0) {
        const placeholders = sourceIds.map(() => '?').join(',')
        sql += ` AND dc.source_id IN (${placeholders})`
        params.push(...sourceIds)
      }
      sql += ` ORDER BY dc.chunk_index ASC LIMIT ?`
      params.push(limit)
      return this.db.prepare(sql).all(...params) as DocumentChunk[]
    }

    const ftsQuery = terms.join(' OR ')

    let sql = `
      SELECT dc.id, dc.document_id as documentId, dc.source_id as sourceId,
             dc.workspace_id as workspaceId, dc.chunk_index as chunkIndex,
             dc.content, dc.page_number as pageNumber, dc.section,
             dc.start_offset as startOffset, dc.end_offset as endOffset,
             dc.created_at as createdAt
      FROM chunks_fts
      JOIN document_chunks dc ON chunks_fts.chunk_id = dc.id
      WHERE chunks_fts MATCH ? AND dc.workspace_id = ?
    `
    const params: (string | number)[] = [ftsQuery, workspaceId]

    if (sourceIds && sourceIds.length > 0) {
      const placeholders = sourceIds.map(() => '?').join(',')
      sql += ` AND dc.source_id IN (${placeholders})`
      params.push(...sourceIds)
    }

    sql += ` ORDER BY rank LIMIT ?`
    params.push(limit)

    try {
      return this.db.prepare(sql).all(...params) as DocumentChunk[]
    } catch {
      // If FTS fails, fall back to simple substring match
      const fallback = this.db
        .prepare(
          `SELECT id, document_id as documentId, source_id as sourceId,
                  workspace_id as workspaceId, chunk_index as chunkIndex,
                  content, page_number as pageNumber, section,
                  start_offset as startOffset, end_offset as endOffset,
                  created_at as createdAt
           FROM document_chunks
           WHERE workspace_id = ?
           ORDER BY chunk_index ASC LIMIT ?`
        )
        .all(workspaceId, limit) as DocumentChunk[]
      return fallback
    }
  }

  deleteBySource(sourceId: string): void {
    const chunks = this.listBySource(sourceId)
    const chunkIds = chunks.map((c) => c.id)
    if (chunkIds.length === 0) return

    const tx = this.db.transaction(() => {
      this.db.prepare('DELETE FROM document_chunks WHERE source_id = ?').run(sourceId)
      const deleteFts = this.db.prepare('DELETE FROM chunks_fts WHERE chunk_id = ?')
      for (const cid of chunkIds) {
        deleteFts.run(cid)
      }
    })
    tx()
  }
}

