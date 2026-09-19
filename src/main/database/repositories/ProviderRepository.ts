import type Database from 'better-sqlite3'
import type { Provider, ProviderType } from '@shared/types/provider'

interface ProviderRow {
  id: string
  name: string
  type: string
  endpoint: string | null
  enabled: number
  is_local: number
  created_at: string
  updated_at: string
}

export class ProviderRepository {
  constructor(private db: Database.Database) {}

  list(): Provider[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, type, endpoint, enabled, is_local,
                created_at, updated_at
         FROM providers
         ORDER BY is_local DESC, name ASC`
      )
      .all() as ProviderRow[]

    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type as ProviderType,
      endpoint: r.endpoint,
      enabled: Boolean(r.enabled),
      isLocal: Boolean(r.is_local),
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }))
  }

  get(id: string): Provider | null {
    const row = this.db
      .prepare(
        `SELECT id, name, type, endpoint, enabled, is_local,
                created_at, updated_at
         FROM providers
         WHERE id = ?`
      )
      .get(id) as ProviderRow | undefined

    if (!row) return null
    return {
      id: row.id,
      name: row.name,
      type: row.type as ProviderType,
      endpoint: row.endpoint,
      enabled: Boolean(row.enabled),
      isLocal: Boolean(row.is_local),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }

  upsert(p: {
    id: string
    name: string
    type: ProviderType
    endpoint?: string | null
    enabled?: boolean
    isLocal?: boolean
  }): Provider {
    const now = new Date().toISOString()
    const enabled = p.enabled !== undefined ? (p.enabled ? 1 : 0) : 1
    const isLocal = p.isLocal !== undefined ? (p.isLocal ? 1 : 0) : 0

    this.db
      .prepare(
        `INSERT INTO providers (id, name, type, endpoint, enabled, is_local, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           type = excluded.type,
           endpoint = excluded.endpoint,
           enabled = excluded.enabled,
           is_local = excluded.is_local,
           updated_at = excluded.updated_at`
      )
      .run(p.id, p.name, p.type, p.endpoint || null, enabled, isLocal, now, now)

    return {
      id: p.id,
      name: p.name,
      type: p.type,
      endpoint: p.endpoint || null,
      enabled: Boolean(enabled),
      isLocal: Boolean(isLocal),
      createdAt: now,
      updatedAt: now
    }
  }

  delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM providers WHERE id = ?').run(id)
    return res.changes > 0
  }
}
