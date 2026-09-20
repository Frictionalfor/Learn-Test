import { create } from 'zustand'
import type {
  SummaryRequest,
  ExplainRequest,
  LearningResponse
} from '@shared/types/learning'

interface LearningState {
  result: LearningResponse | null
  isLoading: boolean
  error: string | null

  generateSummary: (req: SummaryRequest) => Promise<LearningResponse>
  explainConcept: (req: ExplainRequest) => Promise<LearningResponse>
  clearResult: () => void
}

export const useLearningStore = create<LearningState>((set) => ({
  result: null,
  isLoading: false,
  error: null,

  generateSummary: async (req) => {
    set({ isLoading: true, error: null, result: null })
    try {
      const res = await window.learnTest.learning.generateSummary(req)
      set({ result: res })
      return res
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
      throw err
    } finally {
      set({ isLoading: false })
    }
  },

  explainConcept: async (req) => {
    set({ isLoading: true, error: null, result: null })
    try {
      const res = await window.learnTest.learning.explainConcept(req)
      set({ result: res })
      return res
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
      throw err
    } finally {
      set({ isLoading: false })
    }
  },

  clearResult: () => set({ result: null, error: null })
}))
