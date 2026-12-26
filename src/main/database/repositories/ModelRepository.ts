import type Database from 'better-sqlite3'
import type { Model, ModelCapabilities, ModelSource } from '@shared/types/provider'

export class ModelRepository {
  constructor(private db: Database.Database) {}

  list(providerId?: string): Model[] {
    let sql = `
      SELECT id, provider_id as providerId, model_id as modelId,
             display_name as displayName, source, context_window as contextWindow,
             capabilities_json as capabilitiesJson,
             available = 1 as available,
             created_at as createdAt, updated_at as updatedAt
      FROM models
    `
    const params: string[] = []
    if (providerId) {
      sql += ' WHERE provider_id = ?'
      params.push(providerId)
    }
    sql += ` ORDER BY source ASC,
             CASE
               WHEN model_id LIKE '%3.6-flash%' THEN 0
               WHEN model_id LIKE '%flash-latest%' THEN 1
               WHEN model_id LIKE '%3.5-flash%' THEN 2
               WHEN model_id LIKE '%3.7-flash%' THEN 3
               WHEN model_id LIKE '%gpt-4o%' THEN 4
               WHEN model_id LIKE '%sonnet%' THEN 5
               ELSE 10
             END,
             display_name ASC`

    const rows = this.db.prepare(sql).all(...params) as {
      id: string
      providerId: string
      modelId: string
      displayName: string
      source: string
      contextWindow: number | null
      capabilitiesJson: string | null
      available: number
      createdAt: string
      updatedAt: string
    }[]

    return rows.map((r) => {
      let capabilities: ModelCapabilities = {
        chat: true,
        streaming: true,
        vision: false,
        embeddings: false,
        tools: false,
        structuredOutput: true
      }
      if (r.capabilitiesJson) {
        try {
          capabilities = JSON.parse(r.capabilitiesJson)
        } catch {}
      }

      return {
        id: r.id,
        providerId: r.providerId,
        modelId: r.modelId,
        displayName: r.displayName,
        source: r.source as ModelSource,
        capabilities,
        contextWindow: r.contextWindow || undefined,
        available: Boolean(r.available),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt
      }
    })
  }

  get(idOrModelId: string): Model | null {
    const row = this.db
      .prepare(
        `SELECT id, provider_id as providerId, model_id as modelId,
                display_name as displayName, source, context_window as contextWindow,
                capabilities_json as capabilitiesJson,
                available = 1 as available,
                created_at as createdAt, updated_at as updatedAt
         FROM models
         WHERE id = ? OR model_id = ?`
      )
      .get(idOrModelId, idOrModelId) as
      | {
          id: string
          providerId: string
          modelId: string
          displayName: string
          source: string
          contextWindow: number | null
          capabilitiesJson: string | null
          available: number
          createdAt: string
          updatedAt: string
        }
      | undefined

    if (!row) return null

    let capabilities: ModelCapabilities = {
      chat: true,
      streaming: true,
      vision: false,
      embeddings: false,
      tools: false,
      structuredOutput: true
    }
    if (row.capabilitiesJson) {
      try {
        capabilities = JSON.parse(row.capabilitiesJson)
      } catch {}
    }

    return {
      id: row.id,
      providerId: row.providerId,
      modelId: row.modelId,
      displayName: row.displayName,
      source: row.source as ModelSource,
      capabilities,
      contextWindow: row.contextWindow || undefined,
      available: Boolean(row.available),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    }
  }

  upsert(model: Model): void {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO models
           (id, provider_id, model_id, display_name, source, context_window, capabilities_json, available, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           display_name = excluded.display_name,
           source = excluded.source,
           context_window = excluded.context_window,
           capabilities_json = excluded.capabilities_json,
           available = excluded.available,
           updated_at = excluded.updated_at`
      )
      .run(
        model.id,
        model.providerId,
        model.modelId,
        model.displayName,
        model.source,
        model.contextWindow || null,
        JSON.stringify(model.capabilities),
        model.available ? 1 : 0,
        now,
        now
      )
  }

  upsertBatch(models: Model[]): void {
    if (models.length === 0) return
    const tx = this.db.transaction((items: Model[]) => {
      for (const m of items) {
        this.upsert(m)
      }
    })
    tx(models)
  }

  setProviderAvailability(providerId: string, available: boolean): void {
    const now = new Date().toISOString()
    this.db
      .prepare('UPDATE models SET available = ?, updated_at = ? WHERE provider_id = ?')
      .run(available ? 1 : 0, now, providerId)
  }
}
