import { create } from 'zustand'
import type {
  Test,
  Question,
  GenerateTestDTO,
  SubmitTestDTO,
  TestResult
} from '@shared/types/test'

interface TestState {
  tests: Test[]
  activeTest: { test: Test; questions: Question[] } | null
  lastResult: TestResult | null
  isLoading: boolean
  isGenerating: boolean
  error: string | null
  generationWarning: string | null

  loadTests: (workspaceId: string) => Promise<void>
  loadTestDetails: (testId: string) => Promise<void>
  generateTest: (dto: GenerateTestDTO) => Promise<Test>
  submitTest: (dto: SubmitTestDTO) => Promise<TestResult>
  deleteTest: (testId: string, workspaceId: string) => Promise<void>
  clearActiveTest: () => void
  dismissResult: () => void
  clearGenerationWarning: () => void
}

export const useTestStore = create<TestState>((set, get) => ({
  tests: [],
  activeTest: null,
  lastResult: null,
  isLoading: false,
  isGenerating: false,
  error: null,
  generationWarning: null,

  loadTests: async (workspaceId) => {
    set({ isLoading: true, error: null })
    try {
      const list = await window.learnTest.tests.list(workspaceId)
      set({ tests: list })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  loadTestDetails: async (testId) => {
    set({ isLoading: true, error: null })
    try {
      const details = await window.learnTest.tests.get(testId)
      set({ activeTest: details })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  generateTest: async (dto) => {
    set({ isGenerating: true, error: null, generationWarning: null })
    try {
      const created = await window.learnTest.tests.generate(dto)
      await get().loadTests(dto.workspaceId)
      await get().loadTestDetails(created.id)
      if (created.generationWarning) {
        set({ generationWarning: created.generationWarning })
      }
      return created
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
      throw err
    } finally {
      set({ isGenerating: false })
    }
  },

  submitTest: async (dto) => {
    set({ isLoading: true, error: null })
    try {
      const result = await window.learnTest.tests.submit(dto)
      set({ lastResult: result })
      if (result.test.workspaceId) {
        await get().loadTests(result.test.workspaceId)
      }
      return result
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
      throw err
    } finally {
      set({ isLoading: false })
    }
  },

  deleteTest: async (testId, workspaceId) => {
    try {
      await window.learnTest.tests.delete(testId)
      await get().loadTests(workspaceId)
      if (get().activeTest?.test.id === testId) {
        set({ activeTest: null })
      }
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  clearActiveTest: () => set({ activeTest: null }),
  dismissResult: () => set({ activeTest: null, lastResult: null }),
  clearGenerationWarning: () => set({ generationWarning: null })
}))
