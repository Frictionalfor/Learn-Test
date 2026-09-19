import type Database from 'better-sqlite3'
import type { SearchResultItem } from '@shared/types/search'

export class SearchService {
  constructor(private db: Database.Database) {}

  globalSearch(workspaceId: string, rawQuery: string): SearchResultItem[] {
    const query = rawQuery.trim()
    if (!query) return []
    const wildcard = `%${query}%`
    const results: SearchResultItem[] = []

    // 1. Search Sources
    const sourceRows = this.db
      .prepare(
        `SELECT id, name as title, status as snippet
         FROM sources
         WHERE workspace_id = ? AND name LIKE ?
         LIMIT 4`
      )
      .all(workspaceId, wildcard) as { id: string; title: string; snippet: string }[]

    for (const r of sourceRows) {
      results.push({
        id: r.id,
        type: 'source',
        title: r.title,
        snippet: `Source file (${r.snippet})`,
        workspaceId
      })
    }

    // 2. Search Notes
    const noteRows = this.db
      .prepare(
        `SELECT id, title, substr(content, 1, 120) as snippet
         FROM notes
         WHERE workspace_id = ? AND (title LIKE ? OR content LIKE ?)
         LIMIT 4`
      )
      .all(workspaceId, wildcard, wildcard) as {
        id: string
        title: string
        snippet: string
      }[]

    for (const r of noteRows) {
      results.push({
        id: r.id,
        type: 'note',
        title: r.title,
        snippet: r.snippet || 'Note document',
        workspaceId
      })
    }

    // 3. Search Flashcards
    const flashRows = this.db
      .prepare(
        `SELECT id, front as title, substr(back, 1, 120) as snippet
         FROM flashcards
         WHERE workspace_id = ? AND (front LIKE ? OR back LIKE ?)
         LIMIT 4`
      )
      .all(workspaceId, wildcard, wildcard) as {
        id: string
        title: string
        snippet: string
      }[]

    for (const r of flashRows) {
      results.push({
        id: r.id,
        type: 'flashcard',
        title: r.title,
        snippet: r.snippet,
        workspaceId
      })
    }

    // 4. Search Tests
    const testRows = this.db
      .prepare(
        `SELECT id, title, difficulty || ' • ' || question_count || ' Questions' as snippet
         FROM tests
         WHERE workspace_id = ? AND title LIKE ?
         LIMIT 4`
      )
      .all(workspaceId, wildcard) as { id: string; title: string; snippet: string }[]

    for (const r of testRows) {
      results.push({
        id: r.id,
        type: 'test',
        title: r.title,
        snippet: r.snippet,
        workspaceId
      })
    }

    // 5. Search Messages
    const msgRows = this.db
      .prepare(
        `SELECT m.id, 'Chat: ' || c.title as title, substr(m.content, 1, 120) as snippet
         FROM messages m
         JOIN conversations c ON m.conversation_id = c.id
         WHERE c.workspace_id = ? AND m.content LIKE ?
         LIMIT 4`
      )
      .all(workspaceId, wildcard) as { id: string; title: string; snippet: string }[]

    for (const r of msgRows) {
      results.push({
        id: r.id,
        type: 'message',
        title: r.title,
        snippet: r.snippet,
        workspaceId
      })
    }

    return results
  }
}
