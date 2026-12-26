import type { EmbeddingProvider } from './EmbeddingProvider'
import { sanitizeErrorMessage } from '../../utils/errorNormalizer'

/**
 * OpenAI-compatible embeddings adapter for local runtimes such as LM Studio.
 */
export class OpenAICompatibleEmbeddingProvider implements EmbeddingProvider {
  readonly id = 'openai-compatible-embeddings'
  readonly name = 'Local OpenAI-Compatible Embeddings'

  constructor(
    private endpoint = 'http://127.0.0.1:1234/v1',
    private model = 'text-embedding-nomic-embed-text-v1.5'
  ) {}

  async embed(text: string): Promise<number[]> {
    const batch = await this.embedBatch([text])
    return batch[0] || []
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return []
    const base = this.endpoint.replace(/\/+$/, '')
    const res = await fetch(`${base}/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        input: texts
      }),
      signal: AbortSignal.timeout(10000)
    })

    if (!res.ok) {
      const errText = sanitizeErrorMessage(await res.text().catch(() => ''))
      throw new Error(
        `Local OpenAI-compatible embedding failed (${res.status}): ${errText || res.statusText}`
      )
    }

    const data = (await res.json()) as {
      data?: Array<{ index?: number; embedding?: number[] }>
    }
    if (!Array.isArray(data.data) || data.data.length === 0) {
      throw new Error('Local OpenAI-compatible embedding response contained no vectors')
    }

    const sorted = [...data.data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    return sorted.map((item) => item.embedding || [])
  }
}
