import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import path from 'path'
import { DatabaseConnection } from '../src/main/database/connection'
import { TestRepository } from '../src/main/database/repositories/TestRepository'
import { WorkspaceRepository } from '../src/main/database/repositories/WorkspaceRepository'
import { TestService } from '../src/main/services/TestService'
import type { Retriever } from '../src/main/rag/retriever'
import type { AIGateway } from '../src/main/ai/AIGateway'

describe('TestService', () => {
  let dbConn: DatabaseConnection
  let testRepo: TestRepository
  let workspaceId: string

  beforeEach(() => {
    dbConn = new DatabaseConnection(':memory:', path.resolve(__dirname, '../migrations'))
    testRepo = new TestRepository(dbConn.instance)
    workspaceId = new WorkspaceRepository(dbConn.instance).create({ name: 'Assessment' }).id
  })

  afterEach(() => {
    dbConn.close()
  })

  it('requests only missing questions when the model returns too few', async () => {
    const firstResponse = {
      title: 'Photosynthesis',
      questions: [
        {
          question: 'What pigment absorbs light in plants?',
          options: ['Chlorophyll', 'Keratin', 'Melanin', 'Collagen'],
          correctAnswer: 'Chlorophyll'
        },
        {
          question: 'What gas is released during photosynthesis?',
          options: ['Oxygen', 'Nitrogen', 'Methane', 'Helium'],
          correctAnswer: 'Oxygen'
        }
      ]
    }
    const supplementResponse = {
      title: 'Photosynthesis',
      questions: [
        {
          question: 'Which sugar stores energy made during photosynthesis?',
          options: ['Glucose', 'Lactose', 'Cellulose', 'Maltose'],
          correctAnswer: 'Glucose'
        }
      ]
    }
    const aiGateway = {
      chat: vi
        .fn()
        .mockResolvedValueOnce({ text: JSON.stringify(firstResponse) })
        .mockResolvedValueOnce({ text: JSON.stringify(supplementResponse) })
    }
    const service = new TestService(
      testRepo,
      {} as Retriever,
      aiGateway as unknown as AIGateway
    )

    const test = await service.generateTest({
      workspaceId,
      topic: 'Photosynthesis',
      questionCount: 3,
      difficulty: 'medium'
    })

    expect(aiGateway.chat).toHaveBeenCalledTimes(2)
    expect(aiGateway.chat.mock.calls[1][0].messages[1].content).toContain(
      'Generate exactly 1 additional'
    )
    expect(test.questionCount).toBe(3)
    expect(test.generationWarning).toBeUndefined()
    expect(testRepo.get(test.id)?.questions).toHaveLength(3)
  })
})
