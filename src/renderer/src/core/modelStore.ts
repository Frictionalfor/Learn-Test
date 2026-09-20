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
  hasInitialScanned: boolean
  autoDetectedNotice: string | null
  error: string | null

  loadData: () => Promise<void>
  setActiveModelId: (modelId: string | null) => void
  setPrivacyMode: (enabled: boolean) => Promise<void>
  detectLocalModels: () => Promise<number>
  dismissNotice: () => void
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
  hasInitialScanned: false,
  autoDetectedNotice: null,
  error: null,

  loadData: async () => {
    set({ isLoading: true, error: null })
    try {
      const [providers, models, privacy] = await Promise.all([
        window.learnTest.ai.listProviders(),
        window.learnTest.ai.listModels(),
        window.learnTest.ai.getPrivacyMode()
      ])

      let activeId = get().activeModelId || localStorage.getItem('learntest_active_model') || null
      const localModels = models.filter((m) => m.source === 'local')

      // Auto-prioritize local models (e.g. Ollama) if privacy is on
      if (privacy) {
        if (!activeId || !localModels.some((m) => m.id === activeId)) {
          activeId = localModels.length > 0 ? localModels[0].id : null
        }
      } else if (!activeId || !models.some((m) => m.id === activeId)) {
        // Find flagship cloud model (e.g. Gemini 3.6 Flash) or local model
        const flagshipCloud = models.find(
          (m) => m.source === 'cloud' && (m.id.includes('3.6-flash') || m.id.includes('flash-latest'))
        )
        if (flagshipCloud) {
          activeId = flagshipCloud.id
        } else if (localModels.length > 0) {
          activeId = localModels[0].id
        } else if (models.length > 0) {
          activeId = models[0].id
        }
      }

      set({
        providers,
        models,
        privacyMode: privacy,
        activeModelId: activeId
      })

      // Non-blocking auto-scan for local models on startup if not already scanned
      if (!get().hasInitialScanned) {
        set({ hasInitialScanned: true })
        setTimeout(() => {
          get().detectLocalModels().catch(() => {})
        }, 150)
      }
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  setActiveModelId: (modelId) => {
    if (modelId) {
      localStorage.setItem('learntest_active_model', modelId)
    } else {
      localStorage.removeItem('learntest_active_model')
    }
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

  dismissNotice: () => {
    set({ autoDetectedNotice: null })
  },

  detectLocalModels: async () => {
    set({ isDetecting: true })
    try {
      const detected = await window.learnTest.ai.detectLocalModels()
      await get().loadData()

      if (detected.length > 0) {
        const freshModels = get().models
        const localModels = freshModels.filter((m) => m.source === 'local')

        // If active model is not already a valid local model, activate the first detected local model!
        const current = freshModels.find((m) => m.id === get().activeModelId)
        if (!current || current.source !== 'local') {
          set({
            activeModelId: localModels[0].id,
            autoDetectedNotice: `Auto-detected ${localModels[0].displayName}`
          })
        }
      }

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
