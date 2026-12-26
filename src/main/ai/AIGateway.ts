import type { ModelRouter, RoutedTarget } from './ModelRouter'
import type { ProviderRegistry } from './ProviderRegistry'
import type { ModelRepository } from '../database/repositories/ModelRepository'
import type { ProviderRepository } from '../database/repositories/ProviderRepository'
import type { AdapterChatRequest, AdapterStreamChunk } from './AIProvider'
import type { Model } from '@shared/types/provider'
import { ApplicationError, createAppError, type ErrorCategory } from '@shared/types/error'
import { isAbortError, normalizeAIError, sanitizeErrorMessage } from '../utils/errorNormalizer'

export interface GatewayChatResult {
  text: string
  modelUsed: Model
  fallbackUsed?: boolean
  fallbackReason?: string
}

export type GatewayStreamChunk = AdapterStreamChunk & {
  modelUsed?: Model
  errorCategory?: ErrorCategory
  errorCode?: string
  fallbackUsed?: boolean
  fallbackReason?: string
}

const LOCAL_HEALTH_CACHE_TTL_MS = 5000

interface CachedHealth {
  reachable: boolean
  message?: string
  checkedAt: number
}

export class AIGateway {
  private localHealthCache = new Map<string, CachedHealth>()

  constructor(
    private router: ModelRouter,
    private registry: ProviderRegistry,
    private modelRepo: ModelRepository,
    private providerRepo: ProviderRepository
  ) {}

  clearRuntimeHealthCache(): void {
    this.localHealthCache.clear()
  }

  private getHealthCacheKey(target: RoutedTarget): string {
    return `${target.provider.id}:${target.config.endpoint || 'default'}`
  }

  private async checkLocalRuntime(target: RoutedTarget): Promise<{ reachable: boolean; message?: string }> {
    if (!target.provider.isLocal) {
      return { reachable: true }
    }

    const cacheKey = this.getHealthCacheKey(target)
    const cached = this.localHealthCache.get(cacheKey)
    if (cached && Date.now() - cached.checkedAt < LOCAL_HEALTH_CACHE_TTL_MS) {
      return { reachable: cached.reachable, message: cached.message }
    }

    try {
      const res = await target.provider.testConnection(target.config)
      const sanitizedMsg = res.message ? sanitizeErrorMessage(res.message) : undefined
      this.localHealthCache.set(cacheKey, {
        reachable: res.success,
        message: sanitizedMsg,
        checkedAt: Date.now()
      })
      if (!res.success) {
        return {
          reachable: false,
          message: sanitizedMsg || `${target.provider.name} runtime is unavailable.`
        }
      }
      return { reachable: true }
    } catch (err: unknown) {
      const normalized = normalizeAIError(err, {
        providerName: target.provider.name,
        isLocal: true
      })
      this.localHealthCache.set(cacheKey, {
        reachable: false,
        message: normalized.message,
        checkedAt: Date.now()
      })
      return { reachable: false, message: normalized.message }
    }
  }

  private markLocalUnreachable(target: RoutedTarget, message: string): void {
    if (!target.provider.isLocal) return
    this.localHealthCache.set(this.getHealthCacheKey(target), {
      reachable: false,
      message: sanitizeErrorMessage(message),
      checkedAt: Date.now()
    })
  }

  async chat(
    request: AdapterChatRequest,
    modelId?: string,
    localOnly?: boolean
  ): Promise<GatewayChatResult> {
    const candidates = this.router.resolveCandidates(modelId, localOnly)
    const failedProviders = new Set<string>()
    let lastError: ApplicationError | null = null
    let firstFailureReason: string | undefined

    for (let i = 0; i < candidates.length; i++) {
      const target = candidates[i]

      if (request.signal?.aborted) {
        throw createAppError('PROVIDER', 'Request cancelled.', 'ABORTED', false)
      }

      if (failedProviders.has(target.provider.id)) {
        continue
      }

      if (target.provider.isLocal) {
        const health = await this.checkLocalRuntime(target)
        if (!health.reachable) {
          const reason =
            health.message ||
            `Local AI runtime ${target.provider.name} is unavailable.`
          lastError = createAppError(
            'NETWORK',
            `Local AI runtime unavailable (${target.provider.name}): ${sanitizeErrorMessage(reason)}`,
            'LOCAL_RUNTIME_UNAVAILABLE',
            true
          )
          firstFailureReason = firstFailureReason || lastError.message
          failedProviders.add(target.provider.id)
          console.warn(`[AIGateway] Skipping unreachable local provider "${target.provider.id}": ${lastError.message}`)
          continue
        }
      }

      try {
        const text = await target.provider.chat(
          { ...request, modelId: target.model.modelId },
          target.config
        )
        const fallbackUsed = Boolean(target.isFallback || i > 0 || firstFailureReason)
        return {
          text,
          modelUsed: target.model,
          fallbackUsed,
          fallbackReason: fallbackUsed
            ? firstFailureReason || target.fallbackReason
            : undefined
        }
      } catch (err: unknown) {
        if (isAbortError(err) || request.signal?.aborted) {
          throw createAppError('PROVIDER', 'Request cancelled.', 'ABORTED', false)
        }
        if (err instanceof ApplicationError && err.category === 'SECURITY') {
          throw err
        }

        const normalized = normalizeAIError(err, {
          providerName: target.provider.name,
          modelName: target.model.displayName,
          isLocal: target.provider.isLocal
        })
        lastError = normalized
        firstFailureReason = firstFailureReason || normalized.message

        if (
          normalized.category === 'AUTHENTICATION' ||
          normalized.code === 'LOCAL_RUNTIME_UNAVAILABLE'
        ) {
          failedProviders.add(target.provider.id)
          if (normalized.code === 'LOCAL_RUNTIME_UNAVAILABLE') {
            this.markLocalUnreachable(target, normalized.message)
          }
        }

        console.warn(
          `[AIGateway] Candidate "${target.model.id}" failed (${normalized.category}): ${normalized.message}`
        )
      }
    }

    throw (
      lastError ||
      createAppError(
        'PROVIDER',
        'All configured AI models failed to respond. Check your provider settings or local runtime.'
      )
    )
  }

  async *streamChat(
    request: AdapterChatRequest,
    modelId?: string,
    localOnly?: boolean
  ): AsyncIterable<GatewayStreamChunk> {
    let candidates: RoutedTarget[]
    try {
      candidates = this.router.resolveCandidates(modelId, localOnly)
    } catch (err: unknown) {
      const normalized = normalizeAIError(err)
      yield {
        type: 'error',
        error: normalized.message,
        errorCategory: normalized.category,
        errorCode: normalized.code
      }
      return
    }

    const failedProviders = new Set<string>()
    let lastError: ApplicationError | null = null
    let firstFailureReason: string | undefined

    for (let i = 0; i < candidates.length; i++) {
      const target = candidates[i]

      if (request.signal?.aborted) {
        yield { type: 'done', modelUsed: target.model }
        return
      }

      if (failedProviders.has(target.provider.id)) {
        continue
      }

      if (target.provider.isLocal) {
        const health = await this.checkLocalRuntime(target)
        if (!health.reachable) {
          const reason =
            health.message ||
            `Local AI runtime ${target.provider.name} is unavailable.`
          lastError = createAppError(
            'NETWORK',
            `Local AI runtime unavailable (${target.provider.name}): ${sanitizeErrorMessage(reason)}`,
            'LOCAL_RUNTIME_UNAVAILABLE',
            true
          )
          firstFailureReason = firstFailureReason || lastError.message
          failedProviders.add(target.provider.id)
          console.warn(
            `[AIGateway] Skipping unreachable local provider "${target.provider.id}" for stream: ${lastError.message}`
          )
          continue
        }
      }

      let hasYieldedText = false
      let candidateFailed = false
      const fallbackUsed = Boolean(target.isFallback || i > 0 || firstFailureReason)
      const fallbackReason = fallbackUsed
        ? firstFailureReason || target.fallbackReason
        : undefined

      try {
        const stream = target.provider.streamChat(
          { ...request, modelId: target.model.modelId },
          target.config
        )

        for await (const chunk of stream) {
          if (request.signal?.aborted) {
            yield { type: 'done', modelUsed: target.model }
            return
          }

          if (chunk.type === 'text' && chunk.content) {
            hasYieldedText = true
            yield {
              ...chunk,
              modelUsed: target.model,
              fallbackUsed,
              fallbackReason
            }
          } else if (chunk.type === 'error') {
            const normalized = normalizeAIError(new Error(chunk.error || 'Streaming error'), {
              providerName: target.provider.name,
              modelName: target.model.displayName,
              isLocal: target.provider.isLocal
            })

            if (hasYieldedText) {
              yield {
                type: 'error',
                error: normalized.message,
                errorCategory: normalized.category,
                errorCode: normalized.code,
                modelUsed: target.model
              }
              return
            }

            lastError = normalized
            firstFailureReason = firstFailureReason || normalized.message
            candidateFailed = true

            if (
              normalized.category === 'AUTHENTICATION' ||
              normalized.code === 'LOCAL_RUNTIME_UNAVAILABLE'
            ) {
              failedProviders.add(target.provider.id)
              if (normalized.code === 'LOCAL_RUNTIME_UNAVAILABLE') {
                this.markLocalUnreachable(target, normalized.message)
              }
            }

            console.warn(
              `[AIGateway] Stream candidate "${target.model.id}" failed before output (${normalized.category}): ${normalized.message}`
            )
            break
          } else if (chunk.type === 'done') {
            yield {
              ...chunk,
              modelUsed: target.model,
              fallbackUsed,
              fallbackReason
            }
            return
          }
        }

        if (!candidateFailed) {
          yield {
            type: 'done',
            modelUsed: target.model,
            fallbackUsed,
            fallbackReason
          }
          return
        }
      } catch (err: unknown) {
        if (isAbortError(err) || request.signal?.aborted) {
          yield { type: 'done', modelUsed: target.model }
          return
        }

        const normalized = normalizeAIError(err, {
          providerName: target.provider.name,
          modelName: target.model.displayName,
          isLocal: target.provider.isLocal
        })

        if (hasYieldedText) {
          yield {
            type: 'error',
            error: normalized.message,
            errorCategory: normalized.category,
            errorCode: normalized.code,
            modelUsed: target.model
          }
          return
        }

        lastError = normalized
        firstFailureReason = firstFailureReason || normalized.message

        if (
          normalized.category === 'AUTHENTICATION' ||
          normalized.code === 'LOCAL_RUNTIME_UNAVAILABLE'
        ) {
          failedProviders.add(target.provider.id)
          if (normalized.code === 'LOCAL_RUNTIME_UNAVAILABLE') {
            this.markLocalUnreachable(target, normalized.message)
          }
        }

        console.warn(
          `[AIGateway] Stream candidate "${target.model.id}" threw before output (${normalized.category}): ${normalized.message}`
        )
      }
    }

    const finalError =
      lastError ||
      createAppError(
        'PROVIDER',
        'All configured AI models failed to stream a response. Check your provider settings or local runtime.'
      )

    yield {
      type: 'error',
      error: finalError.message,
      errorCategory: finalError.category,
      errorCode: finalError.code
    }
  }

  /**
   * Scans local runtimes (Ollama, LM Studio) for running instances and registered models.
   * Marks offline local providers unavailable so stale rows are not blindly selected.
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
      let connected = false

      for (const endpoint of uniqueEndpoints) {
        try {
          const testRes = await provider.testConnection({ endpoint })
          if (testRes.success) {
            connected = true
            this.localHealthCache.set(`${provider.id}:${endpoint}`, {
              reachable: true,
              message: sanitizeErrorMessage(testRes.message),
              checkedAt: Date.now()
            })
            this.providerRepo.upsert({
              id: provider.id,
              name: provider.name,
              type: provider.type,
              endpoint,
              enabled: true,
              isLocal: true
            })
            const models = await provider.listModels({ endpoint })
            this.modelRepo.setProviderAvailability(provider.id, false)
            if (models.length > 0) {
              discovered.push(...models)
              this.modelRepo.upsertBatch(models)
            }
            break
          }
        } catch (err: unknown) {
          const msg = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
          console.warn(
            `[AIGateway] Local runtime probe failed for "${provider.id}" at ${endpoint}: ${msg}`
          )
        }
      }

      if (!connected) {
        this.modelRepo.setProviderAvailability(provider.id, false)
        const endpoint = providerEntity?.endpoint || uniqueEndpoints[0] || 'default'
        this.localHealthCache.set(`${provider.id}:${endpoint}`, {
          reachable: false,
          message: `${provider.name} is not reachable`,
          checkedAt: Date.now()
        })
      }
    }

    return discovered
  }
}
