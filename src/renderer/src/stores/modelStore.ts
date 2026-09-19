import { create } from 'zustand'
import type {
  Provider,
  Model,
  ConnectionResult,
  SaveCredentialDTO,
  ConfigureProviderDTO
} from '@shared/types/provider'

interface ModelState {
  providers: Provider[]
  models: Model[]
  activeModelId: string | null
  privacyMode: boolean
  isLoading: boolean
  isDetecting: boolean
  error: string | null

  loadData: () => Promise<void>
  setActiveModelId: (modelId: string | null) => void
  setPrivacyMode: (enabled: boolean) => Promise<void>
  detectLocalModels: () => Promise<number>
  testConnection: (providerId: string) => Promise<ConnectionResult>
  configureProvider: (dto: ConfigureProviderDTO) => Promise<void>
  saveCredential: (dto: SaveCredentialDTO) => Promise<void>
}

export const useModelStore = create<ModelState>((set, get) => ({
  providers: [],
  models: [],
  activeModelId: null,
  privacyMode: false,
  isLoading: false,
  isDetecting: false,
  error: null,

  loadData: async () => {
    set({ isLoading: true, error: null })
    try {
      const [providers, models, privacy] = await Promise.all([
        window.learnTest.ai.listProviders(),
        window.learnTest.ai.listModels(),
        window.learnTest.ai.getPrivacyMode()
      ])

      let activeId = get().activeModelId
      if (!activeId && models.length > 0) {
        if (privacy) {
          const local = models.find((m) => m.source === 'local')
          activeId = local ? local.id : null
        } else {
          activeId = models[0].id
        }
      }

      set({
        providers,
        models,
        privacyMode: privacy,
        activeModelId: activeId
      })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  setActiveModelId: (modelId) => {
    set({ activeModelId: modelId })
  },

  setPrivacyMode: async (enabled) => {
    try {
      await window.learnTest.ai.setPrivacyMode(enabled)
      set({ privacyMode: enabled })
      if (enabled) {
        // If current model is cloud, switch to local model
        const current = get().models.find((m) => m.id === get().activeModelId)
        if (current?.source === 'cloud') {
          const local = get().models.find((m) => m.source === 'local')
          set({ activeModelId: local ? local.id : null })
        }
      }
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  detectLocalModels: async () => {
    set({ isDetecting: true })
    try {
      const detected = await window.learnTest.ai.detectLocalModels()
      await get().loadData()
      return detected.length
    } finally {
      set({ isDetecting: false })
    }
  },

  testConnection: async (providerId) => {
    try {
      const result = await window.learnTest.ai.testConnection(providerId)
      await get().loadData()
      return result
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      return { success: false, message: msg }
    }
  },

  configureProvider: async (dto) => {
    try {
      await window.learnTest.ai.configureProvider(dto)
      await get().loadData()
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
      throw err
    }
  },

  saveCredential: async (dto) => {
    try {
      await window.learnTest.ai.saveCredential(dto)
      await get().loadData()
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
      throw err
    }
  }
}))
