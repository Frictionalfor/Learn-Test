import type { ModelRouter } from './ModelRouter'
import type { ProviderRegistry } from './ProviderRegistry'
import type { ModelRepository } from '../database/repositories/ModelRepository'
import type { ProviderRepository } from '../database/repositories/ProviderRepository'
import type { AdapterChatRequest, AdapterStreamChunk } from './AIProvider'
import type { Model } from '@shared/types/provider'
import { createAppError } from '@shared/types/error'

export class AIGateway {
  constructor(
    private router: ModelRouter,
    private registry: ProviderRegistry,
    private modelRepo: ModelRepository,
    private providerRepo: ProviderRepository
  ) {}

  async chat(
    request: AdapterChatRequest,
    modelId?: string,
    localOnly?: boolean
  ): Promise<{ text: string; modelUsed: Model }> {
    const target = this.router.resolve(modelId, localOnly)
    try {
      const text = await target.provider.chat(
        { ...request, modelId: target.model.modelId },
        target.config
      )
      return { text, modelUsed: target.model }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      const isRetryable =
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('high demand') ||
        msg.includes('timeout') ||
        msg.includes('ECONNRESET')
      throw createAppError(
        'PROVIDER',
        `AI request failed with ${target.provider.name} (${target.model.displayName}): ${msg}`,
        'APP_ERROR',
        isRetryable
      )
    }
  }

  async *streamChat(
    request: AdapterChatRequest,
    modelId?: string,
    localOnly?: boolean
  ): AsyncIterable<AdapterStreamChunk & { modelUsed?: Model }> {
    const target = this.router.resolve(modelId, localOnly)
    try {
      const stream = target.provider.streamChat(
        { ...request, modelId: target.model.modelId },
        target.config
      )
      for await (const chunk of stream) {
        yield { ...chunk, modelUsed: target.model }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      yield {
        type: 'error',
        error: `Streaming failed with ${target.provider.name}: ${msg}`,
        modelUsed: target.model
      }
    }
  }

  /**
   * Scans local runtimes (Ollama, LM Studio) for running instances and registered models.
   */
  async discoverLocalModels(): Promise<Model[]> {
    const discovered: Model[] = []
    const providers = this.registry.list().filter((p) => p.isLocal)

    for (const provider of providers) {
      const providerEntity = this.providerRepo.get(provider.id)
      const candidateEndpoints = [
        providerEntity?.endpoint,
        provider.id === 'ollama' ? 'http://127.0.0.1:11434' : null,
        provider.id === 'ollama' ? 'http://localhost:11434' : null,
        provider.id === 'lmstudio' ? 'http://127.0.0.1:1234/v1' : null,
        provider.id === 'lmstudio' ? 'http://localhost:1234/v1' : null
      ].filter(Boolean) as string[]

      const uniqueEndpoints = Array.from(new Set(candidateEndpoints))

      for (const endpoint of uniqueEndpoints) {
        try {
          const testRes = await provider.testConnection({ endpoint })
          if (testRes.success) {
            this.providerRepo.upsert({
              id: provider.id,
              name: provider.name,
              type: provider.type,
              endpoint,
              enabled: true,
              isLocal: true
            })
            const models = await provider.listModels({ endpoint })
            if (models.length > 0) {
              discovered.push(...models)
              this.modelRepo.upsertBatch(models)
            }
            break
          }
        } catch {
          // Silently try next candidate
        }
      }
    }

    return discovered
  }
}
