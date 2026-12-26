import type { ProviderRegistry } from './ProviderRegistry'
import type { ModelRepository } from '../database/repositories/ModelRepository'
import type { ProviderRepository } from '../database/repositories/ProviderRepository'
import type { CredentialRepository } from '../database/repositories/CredentialRepository'
import type { SettingsRepository } from '../database/repositories/SettingsRepository'
import type { CredentialStorage } from '../security/credentialStorage'
import type { AIProvider, ProviderConnectionConfig } from './AIProvider'
import type { Model } from '@shared/types/provider'
import { ApplicationError, createAppError } from '@shared/types/error'

export interface RoutedTarget {
  provider: AIProvider
  model: Model
  config: ProviderConnectionConfig
  isFallback?: boolean
  fallbackReason?: string
}

type BuildTargetResult =
  | { ok: true; target: RoutedTarget }
  | { ok: false; error: ApplicationError; reason: string }

export class ModelRouter {
  constructor(
    private registry: ProviderRegistry,
    private modelRepo: ModelRepository,
    private providerRepo: ProviderRepository,
    private credRepo: CredentialRepository,
    private settingsRepo: SettingsRepository,
    private credStorage: CredentialStorage
  ) {}

  private buildTarget(
    model: Model,
    options: { requireCloudCredential: boolean }
  ): BuildTargetResult {
    const providerAdapter = this.registry.get(model.providerId)
    if (!providerAdapter) {
      return {
        ok: false,
        error: createAppError(
          'PROVIDER',
          `Provider adapter "${model.providerId}" is not registered.`
        ),
        reason: `provider "${model.providerId}" is not registered`
      }
    }

    const providerEntity = this.providerRepo.get(model.providerId)
    if (providerEntity && !providerEntity.enabled) {
      return {
        ok: false,
        error: createAppError(
          'PROVIDER',
          `Provider "${providerAdapter.name}" is disabled.`
        ),
        reason: `${providerAdapter.name} is disabled`
      }
    }

    const endpoint = providerEntity?.endpoint || null
    let apiKey: string | null = null

    if (!providerAdapter.isLocal) {
      const defaultCred = this.credRepo.getDefault(model.providerId)
      if (!defaultCred) {
        if (options.requireCloudCredential) {
          return {
            ok: false,
            error: createAppError(
              'AUTHENTICATION',
              `No API key configured for provider ${providerAdapter.name}.`
            ),
            reason: `no API key configured for ${providerAdapter.name}`
          }
        }
      } else {
        try {
          apiKey = this.credStorage.decrypt(defaultCred.secureRef)
        } catch (err: unknown) {
          const detail = err instanceof Error ? err.message : 'decryption failed'
          console.warn(
            `[ModelRouter] Credential decrypt failed for provider "${providerAdapter.id}": ${detail}`
          )
          return {
            ok: false,
            error: createAppError(
              'AUTHENTICATION',
              `Stored credential for ${providerAdapter.name} could not be decrypted. Please re-enter your API key in Settings.`,
              'CREDENTIAL_DECRYPT_FAILED',
              false
            ),
            reason: `stored credentials for ${providerAdapter.name} could not be decrypted`
          }
        }
      }
    }

    return {
      ok: true,
      target: {
        provider: providerAdapter,
        model,
        config: {
          endpoint,
          apiKey
        }
      }
    }
  }

  /**
   * Resolves an ordered list of usable model targets respecting privacy mode,
   * credential decryptability, and deterministic fallback ordering.
   */
  resolveCandidates(modelIdOrKey?: string, explicitLocalOnly?: boolean): RoutedTarget[] {
    const isPrivacyMode =
      explicitLocalOnly ?? this.settingsRepo.getBoolean('privacy_local_only', false)

    const allModels = this.modelRepo.list()
    let requestedModel: Model | null = null

    if (modelIdOrKey) {
      requestedModel = this.modelRepo.get(modelIdOrKey)
      if (!requestedModel) {
        // Check if providerId was passed directly (e.g. 'gemini', 'ollama')
        const providerModels = this.modelRepo.list(modelIdOrKey)
        if (providerModels.length > 0) {
          requestedModel = providerModels.find((m) => m.available) || providerModels[0]
        }
      }
    }

    // Hard privacy rule: explicitly requesting a cloud model in Local-Only Mode fails immediately
    if (requestedModel && isPrivacyMode && requestedModel.source === 'cloud') {
      throw createAppError(
        'SECURITY',
        `Cloud model "${requestedModel.displayName}" cannot be used while Local-Only Privacy Mode is active. Switch to a local model or disable Local-Only Mode.`
      )
    }

    const targets: RoutedTarget[] = []
    const seenModelIds = new Set<string>()
    let primaryFailure: ApplicationError | null = null
    let primaryFallbackReason: string | undefined

    // 1. Evaluate explicitly requested model first
    if (requestedModel) {
      const built = this.buildTarget(requestedModel, { requireCloudCredential: false })
      if (built.ok) {
        targets.push(built.target)
        seenModelIds.add(requestedModel.id)
      } else {
        primaryFailure = built.error
        primaryFallbackReason = built.reason
      }
    }

    // Privacy boundary: never silently fall back from a local-only request
    // or an explicitly selected local model to a cloud model.
    const allowCloudFallbacks =
      !isPrivacyMode && (!requestedModel || requestedModel.source !== 'local')

    // 2. Build deterministic fallback list:
    //    - Ready local models first (privacy-safe, fast failure if offline)
    //    - Ready cloud models with decryptable credentials (only if allowed)
    const localCandidates = allModels.filter(
      (m) => m.available && m.source === 'local' && !seenModelIds.has(m.id)
    )
    const cloudCandidates = allowCloudFallbacks
      ? allModels.filter(
          (m) => m.available && m.source === 'cloud' && !seenModelIds.has(m.id)
        )
      : []

    for (const model of localCandidates) {
      const built = this.buildTarget(model, { requireCloudCredential: true })
      if (built.ok) {
        const isFallback = targets.length > 0 || Boolean(primaryFailure)
        targets.push({
          ...built.target,
          isFallback,
          fallbackReason: isFallback ? primaryFallbackReason : undefined
        })
        seenModelIds.add(model.id)
      } else if (!primaryFailure) {
        primaryFailure = built.error
        primaryFallbackReason = built.reason
      }
    }

    for (const model of cloudCandidates) {
      const built = this.buildTarget(model, { requireCloudCredential: true })
      if (built.ok) {
        const isFallback = targets.length > 0 || Boolean(primaryFailure)
        targets.push({
          ...built.target,
          isFallback,
          fallbackReason: isFallback ? primaryFallbackReason : undefined
        })
        seenModelIds.add(model.id)
      } else if (
        !primaryFailure &&
        built.error.code === 'CREDENTIAL_DECRYPT_FAILED'
      ) {
        primaryFailure = built.error
        primaryFallbackReason = built.reason
      }
    }

    if (targets.length === 0) {
      if (primaryFailure) {
        throw primaryFailure
      }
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

    return targets
  }

  /**
   * Resolves the single highest-priority usable model target.
   */
  resolve(modelIdOrKey?: string, explicitLocalOnly?: boolean): RoutedTarget {
    return this.resolveCandidates(modelIdOrKey, explicitLocalOnly)[0]
  }
}
