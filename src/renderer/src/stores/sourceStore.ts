import { create } from 'zustand'
import type { Source, SourceType } from '@shared/types/source'

interface SourceState {
  sources: Source[]
  selectedSourceIds: string[]
  isLoading: boolean
  isImporting: boolean
  error: string | null

  loadSources: (workspaceId: string) => Promise<void>
  toggleSourceSelection: (sourceId: string) => void
  selectAllSources: () => void
  clearSourceSelection: () => void
  selectAndImportFile: (workspaceId: string) => Promise<void>
  importRawContent: (
    workspaceId: string,
    fileName: string,
    content: string,
    sourceType: SourceType
  ) => Promise<void>
  deleteSource: (sourceId: string, workspaceId: string) => Promise<void>
}

export const useSourceStore = create<SourceState>((set, get) => ({
  sources: [],
  selectedSourceIds: [],
  isLoading: false,
  isImporting: false,
  error: null,

  loadSources: async (workspaceId: string) => {
    set({ isLoading: true, error: null })
    try {
      const list = await window.learnTest.sources.list(workspaceId)
      set({ sources: list })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  toggleSourceSelection: (sourceId: string) => {
    set((state) => {
      const exists = state.selectedSourceIds.includes(sourceId)
      return {
        selectedSourceIds: exists
          ? state.selectedSourceIds.filter((id) => id !== sourceId)
          : [...state.selectedSourceIds, sourceId]
      }
    })
  },

  selectAllSources: () => {
    set((state) => ({
      selectedSourceIds: state.sources.map((s) => s.id)
    }))
  },

  clearSourceSelection: () => {
    set({ selectedSourceIds: [] })
  },

  selectAndImportFile: async (workspaceId: string) => {
    set({ isImporting: true, error: null })
    try {
      const selected = await window.learnTest.sources.selectFile()
      if (selected.canceled || !selected.filePath || !selected.fileName) {
        return
      }

      const ext = selected.fileName.split('.').pop()?.toLowerCase() || 'txt'
      let type: SourceType = 'txt'
      if (ext === 'pdf') type = 'pdf'
      else if (ext === 'md' || ext === 'markdown') type = 'markdown'

      await window.learnTest.sources.import({
        workspaceId,
        filePath: selected.filePath,
        fileName: selected.fileName,
        sourceType: type
      })

      // Reload list and poll status for a few seconds
      await get().loadSources(workspaceId)
      const interval = setInterval(async () => {
        await get().loadSources(workspaceId)
        const active = get().sources.find((s) => s.status !== 'ready' && s.status !== 'failed')
        if (!active) {
          clearInterval(interval)
        }
      }, 1000)
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isImporting: false })
    }
  },

  importRawContent: async (workspaceId, fileName, content, sourceType) => {
    set({ isImporting: true, error: null })
    try {
      await window.learnTest.sources.import({
        workspaceId,
        fileName,
        rawContent: content,
        sourceType
      })
      await get().loadSources(workspaceId)
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isImporting: false })
    }
  },

  deleteSource: async (sourceId, _workspaceId) => {
    try {
      await window.learnTest.sources.delete(sourceId)
      set((state) => ({
        sources: state.sources.filter((s) => s.id !== sourceId),
        selectedSourceIds: state.selectedSourceIds.filter((id) => id !== sourceId)
      }))
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  }
}))
