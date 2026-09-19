import type Database from 'better-sqlite3'
import type { Credential } from '@shared/types/provider'

export class CredentialRepository {
  constructor(private db: Database.Database) {}

  listByProvider(providerId: string): Credential[] {
    const rows = this.db
      .prepare(
        `SELECT id, provider_id as providerId, name,
                secure_storage_reference as secureRef,
                is_default = 1 as isDefault,
                created_at as createdAt, updated_at as updatedAt
         FROM credentials
         WHERE provider_id = ?
         ORDER BY is_default DESC, created_at ASC`
      )
      .all(providerId) as {
        id: string
        providerId: string
        name: string
        secureRef: string
        isDefault: number
        createdAt: string
        updatedAt: string
      }[]

    return rows.map((r) => ({
      id: r.id,
      providerId: r.providerId,
      name: r.name,
      maskedKey: '••••••••••••', // Masked safe preview
      isDefault: Boolean(r.isDefault),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt
    }))
  }

  getSecureReference(credentialId: string): string | null {
    const row = this.db
      .prepare(`SELECT secure_storage_reference as ref FROM credentials WHERE id = ?`)
      .get(credentialId) as { ref: string } | undefined
    return row ? row.ref : null
  }

  getDefault(providerId: string): { id: string; secureRef: string } | null {
    const row = this.db
      .prepare(
        `SELECT id, secure_storage_reference as secureRef
         FROM credentials
         WHERE provider_id = ? AND is_default = 1`
      )
      .get(providerId) as { id: string; secureRef: string } | undefined

    if (row) return row

    // Fallback: get first credential
    const first = this.db
      .prepare(
        `SELECT id, secure_storage_reference as secureRef
         FROM credentials
         WHERE provider_id = ?
         ORDER BY created_at ASC LIMIT 1`
      )
      .get(providerId) as { id: string; secureRef: string } | undefined

    return first || null
  }

  create(cred: {
    id: string
    providerId: string
    name: string
    secureReference: string
    isDefault?: boolean
  }): Credential {
    const now = new Date().toISOString()
    const isDefault = cred.isDefault ? 1 : 0

    if (isDefault) {
      // Clear previous default for this provider
      this.db
        .prepare(`UPDATE credentials SET is_default = 0 WHERE provider_id = ?`)
        .run(cred.providerId)
    }

    this.db
      .prepare(
        `INSERT INTO credentials (id, provider_id, name, secure_storage_reference, is_default, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        cred.id,
        cred.providerId,
        cred.name,
        cred.secureReference,
        isDefault,
        now,
        now
      )

    return {
      id: cred.id,
      providerId: cred.providerId,
      name: cred.name,
      maskedKey: '••••••••••••',
      isDefault: Boolean(isDefault),
      createdAt: now,
      updatedAt: now
    }
  }

  delete(id: string): boolean {
    const res = this.db.prepare('DELETE FROM credentials WHERE id = ?').run(id)
    return res.changes > 0
  }
}
