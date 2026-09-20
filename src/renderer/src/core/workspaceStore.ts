import { create } from 'zustand'
import type {
  Workspace,
  WorkspaceStats,
  CreateWorkspaceDTO,
  UpdateWorkspaceDTO
} from '@shared/types/workspace'

interface WorkspaceState {
  workspaces: Workspace[]
  archivedWorkspaces: Workspace[]
  activeWorkspace: Workspace | null
  stats: WorkspaceStats | null
  isLoading: boolean
  error: string | null

  loadWorkspaces: () => Promise<void>
  loadArchivedWorkspaces: () => Promise<void>
  setActiveWorkspace: (workspace: Workspace | null) => Promise<void>
  createWorkspace: (dto: CreateWorkspaceDTO) => Promise<Workspace>
  updateWorkspace: (id: string, dto: UpdateWorkspaceDTO) => Promise<void>
  archiveWorkspace: (id: string) => Promise<void>
  restoreWorkspace: (id: string) => Promise<void>
  deleteWorkspace: (id: string) => Promise<void>
  refreshStats: () => Promise<void>
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspaces: [],
  archivedWorkspaces: [],
  activeWorkspace: null,
  stats: null,
  isLoading: false,
  error: null,

  loadWorkspaces: async () => {
    set({ isLoading: true, error: null })
    try {
      const list = await window.learnTest.workspace.list()
      set({ workspaces: list })
      if (!get().activeWorkspace && list.length > 0) {
        await get().setActiveWorkspace(list[0])
      }
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  loadArchivedWorkspaces: async () => {
    try {
      const list = await window.learnTest.workspace.listArchived()
      set({ archivedWorkspaces: list })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  setActiveWorkspace: async (workspace) => {
    set({ activeWorkspace: workspace })
    if (workspace) {
      await get().refreshStats()
    } else {
      set({ stats: null })
    }
  },

  createWorkspace: async (dto) => {
    set({ isLoading: true, error: null })
    try {
      const created = await window.learnTest.workspace.create(dto)
      const list = await window.learnTest.workspace.list()
      set({ workspaces: list, activeWorkspace: created })
      await get().refreshStats()
      return created
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
      throw err
    } finally {
      set({ isLoading: false })
    }
  },

  updateWorkspace: async (id, dto) => {
    try {
      const updated = await window.learnTest.workspace.update(id, dto)
      set((state) => ({
        workspaces: state.workspaces.map((w) => (w.id === id ? updated : w)),
        activeWorkspace:
          state.activeWorkspace?.id === id ? updated : state.activeWorkspace
      }))
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  archiveWorkspace: async (id) => {
    try {
      await window.learnTest.workspace.archive(id)
      await get().loadWorkspaces()
      await get().loadArchivedWorkspaces()
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  restoreWorkspace: async (id) => {
    try {
      await window.learnTest.workspace.restore(id)
      await get().loadWorkspaces()
      await get().loadArchivedWorkspaces()
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  deleteWorkspace: async (id) => {
    try {
      await window.learnTest.workspace.delete(id)
      const list = await window.learnTest.workspace.list()
      set((state) => {
        const nextActive =
          state.activeWorkspace?.id === id ? (list[0] || null) : state.activeWorkspace
        return { workspaces: list, activeWorkspace: nextActive }
      })
      await get().refreshStats()
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  refreshStats: async () => {
    const active = get().activeWorkspace
    if (!active) return
    try {
      const stats = await window.learnTest.workspace.stats(active.id)
      set({ stats })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  }
}))
