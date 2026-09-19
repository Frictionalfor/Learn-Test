import type Database from 'better-sqlite3'

export class SettingsRepository {
  constructor(private db: Database.Database) {}

  get(key: string): string | null {
    const row = this.db
      .prepare(`SELECT value FROM settings WHERE key = ?`)
      .get(key) as { value: string } | undefined
    return row ? row.value : null
  }

  set(key: string, value: string): void {
    const now = new Date().toISOString()
    this.db
      .prepare(
        `INSERT INTO settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           updated_at = excluded.updated_at`
      )
      .run(key, value, now)
  }

  getBoolean(key: string, defaultValue = false): boolean {
    const val = this.get(key)
    if (val === null) return defaultValue
    return val === 'true' || val === '1'
  }

  setBoolean(key: string, value: boolean): void {
    this.set(key, value ? 'true' : 'false')
  }
}
