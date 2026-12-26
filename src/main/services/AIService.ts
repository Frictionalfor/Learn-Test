import crypto from 'crypto'
import type { ProviderRepository } from '../database/repositories/ProviderRepository'
import type { CredentialRepository } from '../database/repositories/CredentialRepository'
import type { ModelRepository } from '../database/repositories/ModelRepository'
import type { SettingsRepository } from '../database/repositories/SettingsRepository'
import type { ProviderRegistry } from '../ai/ProviderRegistry'
import type { AIGateway } from '../ai/AIGateway'
import type { CredentialStorage } from '../security/credentialStorage'
import type {
  Provider,
  Model,
  Credential,
  ConnectionResult,
  SaveCredentialDTO,
  ConfigureProviderDTO,
  ProviderType
} from '@shared/types/provider'
import { createAppError } from '@shared/types/error'
import { sanitizeErrorMessage } from '../utils/errorNormalizer'

export class AIService {
  constructor(
    private providerRepo: ProviderRepository,
    private credRepo: CredentialRepository,
    private modelRepo: ModelRepository,
    private settingsRepo: SettingsRepository,
    private registry: ProviderRegistry,
    private aiGateway: AIGateway,
    private credStorage: CredentialStorage
  ) {}

  listProviders(): Provider[] {
    const existing = this.providerRepo.list()
    const builtInDefaults: { id: string; name: string; type: ProviderType; endpoint: string; isLocal: boolean }[] = [
      { id: 'ollama', name: 'Ollama', type: 'ollama', endpoint: 'http://127.0.0.1:11434', isLocal: true },
      { id: 'lmstudio', name: 'LM Studio', type: 'lmstudio', endpoint: 'http://127.0.0.1:1234/v1', isLocal: true },
      { id: 'gemini', name: 'Google Gemini', type: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta', isLocal: false },
      { id: 'openai', name: 'OpenAI', type: 'openai', endpoint: 'https://api.openai.com/v1', isLocal: false },
      { id: 'anthropic', name: 'Anthropic Claude', type: 'anthropic', endpoint: 'https://api.anthropic.com/v1', isLocal: false },
      { id: 'openrouter', name: 'OpenRouter', type: 'openrouter', endpoint: 'https://openrouter.ai/api/v1', isLocal: false }
    ]

    for (const b of builtInDefaults) {
      const match = existing.find((p) => p.id === b.id)
      if (!match) {
        const created = this.providerRepo.upsert({
          id: b.id,
          name: b.name,
          type: b.type,
          endpoint: b.endpoint,
          enabled: true,
          isLocal: b.isLocal
        })
        existing.push(created)
      } else if (!match.endpoint) {
        // Automatically populate missing default endpoint
        const updated = this.providerRepo.upsert({
          ...match,
          endpoint: b.endpoint
        })
        const idx = existing.indexOf(match)
        if (idx !== -1) existing[idx] = updated
      }
    }

    return existing.map((p) => ({
      ...p,
      hasCredential: p.isLocal ? true : !!this.credRepo.getDefault(p.id)
    }))
  }

  configureProvider(dto: ConfigureProviderDTO): Provider {
    const id = dto.id || dto.type
    return this.providerRepo.upsert({
      id,
      name: dto.name,
      type: dto.type,
      endpoint: dto.endpoint || null,
      enabled: dto.enabled !== undefined ? dto.enabled : true,
      isLocal: dto.type === 'ollama' || dto.type === 'lmstudio'
    })
  }

  async testConnection(providerId: string): Promise<ConnectionResult> {
    const adapter = this.registry.get(providerId)
    if (!adapter) {
      return { success: false, message: `Unknown provider adapter: ${providerId}` }
    }

    const providerEntity = this.providerRepo.get(providerId)
    const endpoint = providerEntity?.endpoint || null

    let apiKey: string | null = null
    if (!adapter.isLocal) {
      const defaultCred = this.credRepo.getDefault(providerId)
      if (defaultCred) {
        try {
          apiKey = this.credStorage.decrypt(defaultCred.secureRef)
        } catch (err: unknown) {
          const detail = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
          console.warn(`[AIService] Failed to decrypt credential for "${providerId}": ${detail}`)
          return {
            success: false,
            message: 'Stored API key could not be decrypted. Please re-enter it in Settings.'
          }
        }
      }
    }

    const result = await adapter.testConnection({ endpoint, apiKey })
    if (result.success) {
      // Auto-discover models if connected
      try {
        const models = await adapter.listModels({ endpoint, apiKey })
        if (models.length > 0) {
          this.modelRepo.upsertBatch(models)
        }
      } catch (err: unknown) {
        const detail = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
        console.warn(`[AIService] Model discovery failed after connecting to "${providerId}": ${detail}`)
      }
    }
    return {
      ...result,
      message: sanitizeErrorMessage(result.message)
    }
  }

  listModels(providerId?: string): Model[] {
    return this.modelRepo.list(providerId)
  }

  async detectLocalModels(): Promise<Model[]> {
    return this.aiGateway.discoverLocalModels()
  }

  listCredentials(providerId: string): Credential[] {
    return this.credRepo.listByProvider(providerId)
  }

  saveCredential(dto: SaveCredentialDTO): Credential {
    if (!dto.apiKey || !dto.apiKey.trim()) {
      throw createAppError('VALIDATION', 'API key cannot be empty')
    }

    // Encrypt secret using OS secure storage / AES-256 fallback
    const secureRef = this.credStorage.encrypt(dto.apiKey.trim())
    const credId = crypto.randomUUID()

    const cred = this.credRepo.create({
      id: credId,
      providerId: dto.providerId,
      name: dto.name.trim() || 'Default Key',
      secureReference: secureRef,
      isDefault: dto.isDefault ?? true
    })

    // Automatically trigger connection test and model discovery
    this.testConnection(dto.providerId).catch((err: unknown) => {
      const detail = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
      console.warn(`[AIService] Background connection test failed for "${dto.providerId}": ${detail}`)
    })

    return cred
  }

  deleteCredential(id: string): boolean {
    return this.credRepo.delete(id)
  }

  getPrivacyMode(): boolean {
    return this.settingsRepo.getBoolean('privacy_local_only', false)
  }

  setPrivacyMode(enabled: boolean): boolean {
    this.settingsRepo.setBoolean('privacy_local_only', enabled)
    return enabled
  }
}
