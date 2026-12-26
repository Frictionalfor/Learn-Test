import type { ModelRepository } from '../../database/repositories/ModelRepository'
import type { ProviderRepository } from '../../database/repositories/ProviderRepository'
import type { EmbeddingProvider } from './EmbeddingProvider'
import { OllamaEmbeddingProvider } from './OllamaEmbeddingProvider'
import { OpenAICompatibleEmbeddingProvider } from './OpenAICompatibleEmbeddingProvider'

/**
 * Resolves a local embedding provider from registered local models (Ollama or
 * LM Studio) that advertise the embeddings capability. Throws when none is
 * available so Retriever can fall back to deterministic FTS5 BM25 without
 * contacting external services.
 */
export class LocalEmbeddingProvider implements EmbeddingProvider {
  readonly id = 'local-embeddings'
  readonly name = 'Local Embeddings'

  constructor(
    private modelRepo: ModelRepository,
    private providerRepo: ProviderRepository
  ) {}

  private resolve(): EmbeddingProvider {
    const localEmbeddingModels = this.modelRepo
      .list()
      .filter(
        (m) =>
          m.source === 'local' &&
          m.available &&
          m.capabilities.embeddings &&
          (m.providerId === 'ollama' || m.providerId === 'lmstudio')
      )

    // Prefer Ollama first, then LM Studio (deterministic order)
    const model =
      localEmbeddingModels.find((m) => m.providerId === 'ollama') ||
      localEmbeddingModels.find((m) => m.providerId === 'lmstudio')

    if (!model) {
      throw new Error(
        'No local embedding model is available (install an embedding model in Ollama or LM Studio to enable hybrid vector reranking)'
      )
    }

    const providerEntity = this.providerRepo.get(model.providerId)
    if (model.providerId === 'lmstudio') {
      const endpoint = providerEntity?.endpoint || 'http://127.0.0.1:1234/v1'
      return new OpenAICompatibleEmbeddingProvider(endpoint, model.modelId)
    }

    const endpoint = providerEntity?.endpoint || 'http://127.0.0.1:11434'
    return new OllamaEmbeddingProvider(endpoint, model.modelId)
  }

  async embed(text: string): Promise<number[]> {
    return this.resolve().embed(text)
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    return this.resolve().embedBatch(texts)
  }
}
