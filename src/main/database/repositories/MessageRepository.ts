import type Database from 'better-sqlite3'
import type { Message, MessageCitation, MessageRole } from '@shared/types/chat'

export class MessageRepository {
  constructor(private db: Database.Database) {}

  listByConversation(conversationId: string): Message[] {
    const rawMessages = this.db
      .prepare(
        `SELECT m.id, m.conversation_id as conversationId, m.role, m.content,
                m.model_id as modelId, m.created_at as createdAt,
                mod.display_name as modelDisplayName
         FROM messages m
         LEFT JOIN models mod ON m.model_id = mod.id
         WHERE m.conversation_id = ?
         ORDER BY m.created_at ASC`
      )
      .all(conversationId) as (Message & { role: string })[]

    if (rawMessages.length === 0) return []

    // Fetch citations
    const messageIds = rawMessages.map((m) => m.id)
    const placeholders = messageIds.map(() => '?').join(',')
    const citationRows = this.db
      .prepare(
        `SELECT mc.id, mc.message_id as messageId, mc.chunk_id as chunkId,
                mc.created_at as createdAt, dc.page_number as pageNumber,
                dc.content as snippet, s.name as sourceName, s.id as sourceId
         FROM message_citations mc
         JOIN document_chunks dc ON mc.chunk_id = dc.id
         JOIN sources s ON dc.source_id = s.id
         WHERE mc.message_id IN (${placeholders})`
      )
      .all(...messageIds) as (MessageCitation & { messageId: string })[]

    const citationsByMsgId = new Map<string, MessageCitation[]>()
    for (const c of citationRows) {
      const list = citationsByMsgId.get(c.messageId) || []
      list.push({
        id: c.id,
        messageId: c.messageId,
        chunkId: c.chunkId,
        sourceId: c.sourceId,
        sourceName: c.sourceName,
        pageNumber: c.pageNumber,
        snippet: c.snippet ? c.snippet.slice(0, 180) + '...' : undefined,
        createdAt: c.createdAt
      })
      citationsByMsgId.set(c.messageId, list)
    }

    return rawMessages.map((m) => ({
      ...m,
      role: m.role as MessageRole,
      citations: citationsByMsgId.get(m.id) || []
    }))
  }

  create(msg: {
    id: string
    conversationId: string
    role: MessageRole
    content: string
    modelId?: string | null
  }): Message {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO messages (id, conversation_id, role, content, model_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(msg.id, msg.conversationId, msg.role, msg.content, msg.modelId || null, now)

    // Touch conversation updated_at
    this.db
      .prepare(`UPDATE conversations SET updated_at = ? WHERE id = ?`)
      .run(now, msg.conversationId)

    return {
      id: msg.id,
      conversationId: msg.conversationId,
      role: msg.role,
      content: msg.content,
      modelId: msg.modelId || null,
      citations: [],
      createdAt: now
    }
  }

  addCitations(citations: MessageCitation[]): void {
    if (citations.length === 0) return
    const stmt = this.db.prepare(`
      INSERT INTO message_citations (id, message_id, chunk_id, created_at)
      VALUES (?, ?, ?, ?)
    `)

    const tx = this.db.transaction((items: MessageCitation[]) => {
      for (const c of items) {
        stmt.run(c.id, c.messageId, c.chunkId, c.createdAt)
      }
    })

    tx(citations)
  }
}
