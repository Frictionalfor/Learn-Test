import type { EmbeddingProvider } from './EmbeddingProvider'

export class OllamaEmbeddingProvider implements EmbeddingProvider {
  readonly id = 'ollama-embeddings'
  readonly name = 'Ollama Local Embeddings'

  constructor(
    private endpoint = 'http://127.0.0.1:11434',
    private model = 'nomic-embed-text'
  ) {}

  async embed(text: string): Promise<number[]> {
    const res = await fetch(`${this.endpoint.replace(/\/+$/, '')}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.model,
        prompt: text
      }),
      signal: AbortSignal.timeout(10000)
    })
    if (!res.ok) {
      throw new Error(`Ollama embedding failed with status ${res.status}`)
    }
    const data = (await res.json()) as { embedding: number[] }
    return data.embedding || []
  }

  async embedBatch(texts: string[]): Promise<number[][]> {
    const results: number[][] = []
    for (const t of texts) {
      const vec = await this.embed(t)
      results.push(vec)
    }
    return results
  }
}
