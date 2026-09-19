import type Database from 'better-sqlite3'
import type { Provider, ProviderType } from '@shared/types/provider'

export class ProviderRepository {
  constructor(private db: Database.Database) {}

  list(): Provider[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, type, endpoint,
                enabled = 1 as enabled,
                is_local = 1 as isLocal,
                created_at as createdAt, updated_at as updatedAt
         FROM providers
         ORDER BY is_local DESC, name ASC`
      )
      .all() as (Provider & { enabled: number; isLocal: number })[]

    return rows.map((r) => ({
      ...r,
      enabled: Boolean(r.enabled),
      isLocal: Boolean(r.isLocal)
    }))
  }

  get(id: string): Provider | null {
    const row = this.db
      .prepare(
        `SELECT id, name, type, endpoint,
                enabled = 1 as enabled,
                is_local = 1 as isLocal,
                created_at as createdAt, updated_at as updatedAt
         FROM providers
         WHERE id = ?`
      )
      .get(id) as (Provider & { enabled: number; isLocal: number }) | undefined

    if (!row) return null
    return {
      ...row,
      enabled: Boolean(row.enabled),
      isLocal: Boolean(row.isLocal)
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
