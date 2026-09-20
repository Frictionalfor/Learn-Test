import type { ProviderRegistry } from './ProviderRegistry'
import type { ModelRepository } from '../database/repositories/ModelRepository'
import type { ProviderRepository } from '../database/repositories/ProviderRepository'
import type { CredentialRepository } from '../database/repositories/CredentialRepository'
import type { SettingsRepository } from '../database/repositories/SettingsRepository'
import type { CredentialStorage } from '../security/credentialStorage'
import type { AIProvider, ProviderConnectionConfig } from './AIProvider'
import type { Model } from '@shared/types/provider'
import { createAppError } from '@shared/types/error'

export interface RoutedTarget {
  provider: AIProvider
  model: Model
  config: ProviderConnectionConfig
}

export class ModelRouter {
  constructor(
    private registry: ProviderRegistry,
    private modelRepo: ModelRepository,
    private providerRepo: ProviderRepository,
    private credRepo: CredentialRepository,
    private settingsRepo: SettingsRepository,
    private credStorage: CredentialStorage
  ) {}

  resolve(modelIdOrKey?: string, explicitLocalOnly?: boolean): RoutedTarget {
    const isPrivacyMode =
      explicitLocalOnly ?? this.settingsRepo.getBoolean('privacy_local_only', false)

    let model: Model | null = null

    if (modelIdOrKey) {
      model = this.modelRepo.get(modelIdOrKey)
      if (!model) {
        // Check if providerId was passed directly (e.g. 'gemini', 'ollama')
        const providerModels = this.modelRepo.list(modelIdOrKey)
        if (providerModels.length > 0) {
          model = providerModels.find((m) => m.available) || providerModels[0]
        }
      }
    }

    if (!model) {
      // Find a suitable available model
      const allModels = this.modelRepo.list()
      if (isPrivacyMode) {
        model = allModels.find((m) => m.source === 'local' && m.available) || null
      } else {
        // First prioritize models ready to run:
        // 1. Ready local model (e.g. running Ollama)
        // 2. Cloud model with an active configured credential
        model =
          allModels.find((m) => {
            if (!m.available) return false
            if (m.source === 'local') return true
            return !!this.credRepo.getDefault(m.providerId)
          }) ||
          allModels.find((m) => m.available) ||
          null
      }
    }

    if (!model) {
      if (isPrivacyMode) {
        throw createAppError(
          'MODEL',
          'No local model found. Ensure Ollama or LM Studio is running, or disable Local-Only Privacy Mode.'
        )
      }
      throw createAppError(
        'MODEL',
        'No AI model configured. Please configure an AI provider or start a local runtime like Ollama.'
      )
    }

    // Privacy rule verification
    if (isPrivacyMode && model.source === 'cloud') {
      throw createAppError(
        'SECURITY',
        `Cloud model "${model.displayName}" cannot be used while Local-Only Privacy Mode is active. Switch to a local model or disable Local-Only Mode.`
      )
    }

    const providerAdapter = this.registry.get(model.providerId)
    if (!providerAdapter) {
      throw createAppError(
        'PROVIDER',
        `Provider adapter "${model.providerId}" is not registered.`
      )
    }

    // Get provider configuration from DB
    const providerEntity = this.providerRepo.get(model.providerId)
    const endpoint = providerEntity?.endpoint || null

    // Get credential if required
    let apiKey: string | null = null
    if (!providerAdapter.isLocal) {
      const defaultCred = this.credRepo.getDefault(model.providerId)
      if (defaultCred) {
        try {
          apiKey = this.credStorage.decrypt(defaultCred.secureRef)
        } catch {
          throw createAppError(
            'AUTHENTICATION',
            `Failed to decrypt credentials for provider ${providerAdapter.name}`
          )
        }
      }
    }

    return {
      provider: providerAdapter,
      model,
      config: {
        endpoint,
        apiKey
      }
    }
  }
}
