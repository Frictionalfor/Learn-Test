import { create } from 'zustand'
import type { WorkspaceAnalytics } from '@shared/types/analytics'

interface AnalyticsState {
  analytics: WorkspaceAnalytics | null
  isLoading: boolean
  error: string | null

  loadAnalytics: (workspaceId: string) => Promise<void>
  recordSession: (workspaceId: string, durationSeconds: number) => Promise<void>
}

export const useAnalyticsStore = create<AnalyticsState>((set) => ({
  analytics: null,
  isLoading: false,
  error: null,

  loadAnalytics: async (workspaceId: string) => {
    set({ isLoading: true, error: null })
    try {
      const data = await window.learnTest.analytics.getWorkspaceAnalytics(workspaceId)
      set({ analytics: data })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
    } finally {
      set({ isLoading: false })
    }
  },

  recordSession: async (workspaceId: string, durationSeconds: number) => {
    try {
      await window.learnTest.analytics.recordSession(workspaceId, durationSeconds)
      // refresh analytics
      const data = await window.learnTest.analytics.getWorkspaceAnalytics(workspaceId)
      set({ analytics: data })
    } catch (err: unknown) {
      console.error('Failed to record session:', err)
    }
  }
}))
