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
  ConfigureProviderDTO
} from '@shared/types/provider'
import { createAppError } from '@shared/types/error'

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
    return this.providerRepo.list()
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
        } catch {
          return { success: false, message: 'Failed to decrypt provider API key' }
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
      } catch {}
    }
    return result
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

    return this.credRepo.create({
      id: credId,
      providerId: dto.providerId,
      name: dto.name.trim() || 'Default Key',
      secureReference: secureRef,
      isDefault: dto.isDefault ?? true
    })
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
