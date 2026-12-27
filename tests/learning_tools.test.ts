import { describe, expect, it, vi } from 'vitest'
import { LearningToolsService } from '../src/main/services/LearningToolsService'
import type { NoteRepository } from '../src/main/database/repositories/NoteRepository'
import type { Retriever } from '../src/main/rag/retriever'
import type { AIGateway } from '../src/main/ai/AIGateway'

describe('LearningToolsService', () => {
  it('summarizes selected source material without keyword matching', async () => {
    const sourceMaterial =
      '--- BEGIN RETRIEVED REFERENCE MATERIAL ---\nPhotosynthesis converts sunlight into chemical energy.\n--- END RETRIEVED REFERENCE MATERIAL ---'
    const retriever = {
      retrieveWorkspaceMaterial: vi.fn().mockReturnValue({
        citations: [],
        formattedContext: sourceMaterial,
        mode: 'fts5'
      })
    }
    const aiGateway = {
      chat: vi.fn().mockResolvedValue({ text: 'Photosynthesis summary.' })
    }
    const service = new LearningToolsService(
      {} as NoteRepository,
      retriever as unknown as Retriever,
      aiGateway as unknown as AIGateway
    )

    const result = await service.generateSummary({
      workspaceId: 'workspace-1',
      sourceId: 'source-1',
      type: 'short'
    })

    expect(retriever.retrieveWorkspaceMaterial).toHaveBeenCalledWith('workspace-1', {
      limit: 8,
      sourceIds: ['source-1']
    })
    expect(aiGateway.chat).toHaveBeenCalledTimes(1)
    expect(aiGateway.chat).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({ role: 'user', content: expect.stringContaining(sourceMaterial) })
        ])
      }),
      undefined
    )
    expect(result.content).toBe('Photosynthesis summary.')
  })
})
