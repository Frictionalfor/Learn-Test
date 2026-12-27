import { afterEach, describe, expect, it, vi } from 'vitest'
import { DatabaseConnection } from '../src/main/database/connection'
import { TroubleshootingRepository } from '../src/main/database/repositories/TroubleshootingRepository'
import { TroubleshootingService } from '../src/main/services/TroubleshootingService'
import type { AIGateway } from '../src/main/ai/AIGateway'
import type { Retriever } from '../src/main/rag/retriever'
import type { TroubleshootingCase } from '../src/shared/types/troubleshooting'

describe('TroubleshootingRepository', () => {
  let connection: DatabaseConnection | undefined

  afterEach(() => {
    connection?.close()
    connection = undefined
  })

  it('persists workspace-scoped cases, diagnosis, and resolution progress', () => {
    connection = new DatabaseConnection(':memory:')
    const db = connection.instance
    const now = new Date().toISOString()
    const insertWorkspace = db.prepare(
      `INSERT INTO workspaces (id, name, created_at, updated_at)
       VALUES (?, ?, ?, ?)`
    )
    insertWorkspace.run('workspace-a', 'Project A', now, now)
    insertWorkspace.run('workspace-b', 'Project B', now, now)
    const repository = new TroubleshootingRepository(db)

    const created = repository.create({
      workspaceId: 'workspace-a',
      title: 'Build failure',
      problem: 'The application fails to compile'
    })
    expect(repository.list('workspace-a')).toEqual([created])
    expect(repository.list('workspace-b')).toEqual([])

    const analyzed = repository.updateAnalysis(created.id, 'Check the compiler output first.', 'local-model')
    expect(analyzed.analysis).toContain('compiler output')
    expect(analyzed.modelId).toBe('local-model')

    const resolved = repository.update(created.id, {
      status: 'resolved',
      outcome: 'Cleared the stale build cache.'
    })
    expect(resolved.status).toBe('resolved')
    expect(resolved.outcome).toContain('stale build cache')
    expect(repository.delete(created.id)).toBe(true)
    expect(repository.get(created.id)).toBeNull()
  })
})

describe('TroubleshootingService', () => {
  const record: TroubleshootingCase = {
    id: 'case-1',
    workspaceId: 'workspace-1',
    title: 'Build fails',
    problem: 'Compilation reports an unresolved symbol',
    expectedBehavior: 'Build succeeds',
    observedBehavior: 'Build fails during compilation',
    analysis: '',
    modelId: null,
    status: 'open',
    outcome: '',
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString()
  }

  it('uses the workspace issue and scoped sources, then saves the selected model analysis', async () => {
    const caseRepo = {
      get: vi.fn().mockReturnValue(record),
      updateAnalysis: vi.fn().mockImplementation((_id, analysis, modelId) => ({
        ...record,
        analysis,
        modelId
      }))
    } as unknown as TroubleshootingRepository
    const retriever = {
      retrieveHybrid: vi.fn().mockResolvedValue({
        citations: [],
        formattedContext: 'Reference excerpt from README'
      })
    } as unknown as Retriever
    const gateway = {
      chat: vi.fn().mockResolvedValue({
        text: '1. Check the symbol import.',
        modelUsed: { id: 'selected-model' }
      })
    } as unknown as AIGateway
    const service = new TroubleshootingService(caseRepo, retriever, gateway)

    const result = await service.analyze('case-1', {
      workspaceId: 'workspace-1',
      modelId: 'selected-model',
      sourceIds: ['source-1'],
      useLocalOnly: true
    })

    expect(retriever.retrieveHybrid).toHaveBeenCalledWith(
      'workspace-1',
      expect.stringContaining('Compilation reports an unresolved symbol'),
      { limit: 6, sourceIds: ['source-1'] }
    )
    expect(gateway.chat).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({ role: 'system' }),
          expect.objectContaining({
            role: 'user',
            content: expect.stringContaining('Reference excerpt')
          })
        ])
      }),
      'selected-model',
      true
    )
    expect(caseRepo.updateAnalysis).toHaveBeenCalledWith(
      'case-1',
      '1. Check the symbol import.',
      'selected-model'
    )
    expect(result.modelId).toBe('selected-model')
  })

  it('rejects analysis when the case is outside the requested workspace', async () => {
    const caseRepo = {
      get: vi.fn().mockReturnValue({ ...record, workspaceId: 'another-workspace' })
    } as unknown as TroubleshootingRepository
    const retriever = { retrieveHybrid: vi.fn() } as unknown as Retriever
    const gateway = { chat: vi.fn() } as unknown as AIGateway
    const service = new TroubleshootingService(caseRepo, retriever, gateway)

    await expect(service.analyze('case-1', { workspaceId: 'workspace-1' })).rejects.toThrow(
      'Troubleshooting case not found in this workspace'
    )
    expect(retriever.retrieveHybrid).not.toHaveBeenCalled()
    expect(gateway.chat).not.toHaveBeenCalled()
  })
})
