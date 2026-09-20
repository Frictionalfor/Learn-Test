import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import path from 'path'
import { DatabaseConnection } from '../src/main/database/connection'
import { WorkspaceRepository } from '../src/main/database/repositories/WorkspaceRepository'

describe('Workspace Archiving & Recovery', () => {
  let dbConn: DatabaseConnection
  let repo: WorkspaceRepository

  beforeEach(() => {
    const migrationsDir = path.resolve(__dirname, '../migrations')
    dbConn = new DatabaseConnection(':memory:', migrationsDir)
    repo = new WorkspaceRepository(dbConn.instance)
  })

  afterEach(() => {
    dbConn.close()
  })

  it('archives a workspace and removes it from active list', () => {
    const ws1 = repo.create({ name: 'Active Project' })
    const ws2 = repo.create({ name: 'To Be Archived' })

    expect(repo.list().length).toBe(2)
    expect(repo.listArchived().length).toBe(0)

    const archived = repo.archive(ws2.id)
    expect(archived.archivedAt).not.toBeNull()

    const activeList = repo.list()
    expect(activeList.length).toBe(1)
    expect(activeList[0].id).toBe(ws1.id)

    const archivedList = repo.listArchived()
    expect(archivedList.length).toBe(1)
    expect(archivedList[0].id).toBe(ws2.id)
  })

  it('restores an archived workspace back to active list', () => {
    const ws = repo.create({ name: 'Old Subject' })
    repo.archive(ws.id)

    expect(repo.list().length).toBe(0)
    expect(repo.listArchived().length).toBe(1)

    const restored = repo.restore(ws.id)
    expect(restored.archivedAt).toBeNull()

    expect(repo.list().length).toBe(1)
    expect(repo.listArchived().length).toBe(0)
  })
})
