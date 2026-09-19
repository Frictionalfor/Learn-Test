import Database from 'better-sqlite3'
import fs from 'fs'
import path from 'path'

export class DatabaseConnection {
  private db: Database.Database

  constructor(dbPath: string, migrationsDir?: string) {
    // Ensure parent directory exists if not in-memory
    if (dbPath !== ':memory:') {
      const parent = path.dirname(dbPath)
      if (!fs.existsSync(parent)) {
        fs.mkdirSync(parent, { recursive: true })
      }
    }

    this.db = new Database(dbPath)
    this.db.pragma('foreign_keys = ON')
    if (dbPath !== ':memory:') {
      this.db.pragma('journal_mode = WAL')
    }

    this.runMigrations(migrationsDir)
  }

  get instance(): Database.Database {
    return this.db
  }

  private runMigrations(migrationsDir?: string): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
    `)

    // Candidate migration paths
    const candidates = [
      migrationsDir,
      path.resolve(__dirname, '../../migrations'),
      path.resolve(__dirname, '../migrations'),
      path.resolve(process.cwd(), 'migrations')
    ].filter(Boolean) as string[]

    let activeDir: string | undefined
    for (const cand of candidates) {
      if (fs.existsSync(cand)) {
        activeDir = cand
        break
      }
    }

    if (activeDir) {
      const files = fs.readdirSync(activeDir).filter((f) => f.endsWith('.sql')).sort()
      for (const file of files) {
        const match = file.match(/^(\d+)_/)
        if (!match) continue
        const version = parseInt(match[1], 10)

        const existing = this.db
          .prepare('SELECT version FROM schema_migrations WHERE version = ?')
          .get(version)

        if (!existing) {
          const sql = fs.readFileSync(path.join(activeDir, file), 'utf8')
          this.db.transaction(() => {
            this.db.exec(sql)
            this.db
              .prepare(
                'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
              )
              .run(version, file, new Date().toISOString())
          })()
        }
      }
    }
  }

  close(): void {
    this.db.close()
  }
}
