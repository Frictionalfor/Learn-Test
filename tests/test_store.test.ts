import { beforeEach, describe, expect, it } from 'vitest'
import { useTestStore } from '../src/renderer/src/features/tests/store/testStore'

describe('test store', () => {
  beforeEach(() => {
    useTestStore.setState({
      activeTest: null,
      lastResult: null
    })
  })

  it('closes the completed exam when its result transcript is dismissed', () => {
    useTestStore.setState({
      activeTest: {
        test: {
          id: 'test-1',
          workspaceId: 'workspace-1',
          title: 'Review',
          questionCount: 1,
          createdAt: '2026-01-01T00:00:00.000Z'
        },
        questions: []
      },
      lastResult: {
        test: {
          id: 'test-1',
          workspaceId: 'workspace-1',
          title: 'Review',
          questionCount: 1,
          createdAt: '2026-01-01T00:00:00.000Z'
        },
        questions: [],
        answers: [],
        score: 0,
        totalCount: 1,
        correctCount: 0,
        percentage: 0,
        passed: false,
        summary: 'Needs revision.'
      }
    })

    useTestStore.getState().dismissResult()

    expect(useTestStore.getState().lastResult).toBeNull()
    expect(useTestStore.getState().activeTest).toBeNull()
  })
})
