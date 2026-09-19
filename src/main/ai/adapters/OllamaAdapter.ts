import type {
  AIProvider,
  AdapterChatRequest,
  AdapterStreamChunk,
  ProviderConnectionConfig
} from '../AIProvider'
import type { Model, ConnectionResult } from '@shared/types/provider'

export class OllamaAdapter implements AIProvider {
  readonly id = 'ollama'
  readonly name = 'Ollama'
  readonly type = 'ollama' as const
  readonly isLocal = true

  private getEndpoint(config: ProviderConnectionConfig): string {
    let ep = config.endpoint || 'http://127.0.0.1:11434'
    return ep.replace(/\/+$/, '')
  }

  async testConnection(config: ProviderConnectionConfig): Promise<ConnectionResult> {
    const endpoint = this.getEndpoint(config)
    try {
      const res = await fetch(`${endpoint}/api/tags`, {
        method: 'GET',
        signal: AbortSignal.timeout(4000)
      })
      if (!res.ok) {
        return {
          success: false,
          message: `Ollama returned status ${res.status}`
        }
      }
      const data = (await res.json()) as { models?: { name: string }[] }
      const count = data.models?.length || 0
      return {
        success: true,
        message: `Connected successfully. ${count} local model(s) detected.`,
        modelsFound: count
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      return {
        success: false,
        message: `Could not reach Ollama at ${endpoint} (${msg}). Ensure Ollama is running.`
      }
    }
  }

  async listModels(config: ProviderConnectionConfig): Promise<Model[]> {
    const endpoint = this.getEndpoint(config)
    try {
      const res = await fetch(`${endpoint}/api/tags`, {
        method: 'GET',
        signal: AbortSignal.timeout(4000)
      })
      if (!res.ok) return []
      const data = (await res.json()) as {
        models?: {
          name: string
          details?: { parameter_size?: string; family?: string }
        }[]
      }
      if (!data.models) return []

      return data.models.map((m) => ({
        id: `ollama:${m.name}`,
        providerId: this.id,
        modelId: m.name,
        displayName: `${m.name} (Local)`,
        source: 'local' as const,
        capabilities: {
          chat: true,
          streaming: true,
          vision: m.name.toLowerCase().includes('vision') || m.name.toLowerCase().includes('llava'),
          embeddings: true,
          tools: false,
          structuredOutput: true
        },
        available: true
      }))
    } catch {
      return []
    }
  }

  async chat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): Promise<string> {
    const endpoint = this.getEndpoint(config)
    const res = await fetch(`${endpoint}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: request.modelId,
        messages: request.messages,
        stream: false,
        options: {
          temperature: request.temperature ?? 0.7
        }
      }),
      signal: AbortSignal.timeout(60000)
    })

    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      throw new Error(`Ollama error (${res.status}): ${errText || res.statusText}`)
    }

    const data = (await res.json()) as { message?: { content: string } }
    return data.message?.content || ''
  }

  async *streamChat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): AsyncIterable<AdapterStreamChunk> {
    const endpoint = this.getEndpoint(config)
    const res = await fetch(`${endpoint}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: request.modelId,
        messages: request.messages,
        stream: true,
        options: {
          temperature: request.temperature ?? 0.7
        }
      })
    })

    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => '')
      yield {
        type: 'error',
        error: `Ollama error (${res.status}): ${errText || res.statusText}`
      }
      return
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder('utf8')
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed) continue
          try {
            const parsed = JSON.parse(trimmed) as {
              message?: { content: string }
              done?: boolean
            }
            if (parsed.message?.content) {
              yield { type: 'text', content: parsed.message.content }
            }
            if (parsed.done) {
              yield { type: 'done' }
              return
            }
          } catch {}
        }
      }
      yield { type: 'done' }
    } finally {
      reader.releaseLock()
    }
  }
}
