import type {
  AIProvider,
  AdapterChatRequest,
  AdapterStreamChunk,
  ProviderConnectionConfig
} from '../AIProvider'
import type { Model, ConnectionResult, ProviderType } from '@shared/types/provider'
import { isAbortError, sanitizeErrorMessage } from '../../utils/errorNormalizer'

export class OpenAICompatibleAdapter implements AIProvider {
  readonly id: string
  readonly name: string
  readonly type: ProviderType
  readonly isLocal: boolean

  constructor(
    id: string,
    name: string,
    type: ProviderType = 'openai',
    isLocal = false
  ) {
    this.id = id
    this.name = name
    this.type = type
    this.isLocal = isLocal
  }

  private getEndpoint(config: ProviderConnectionConfig): string {
    if (config.endpoint) {
      return config.endpoint.replace(/\/+$/, '')
    }
    if (this.type === 'lmstudio') {
      return 'http://127.0.0.1:1234/v1'
    }
    if (this.type === 'openrouter') {
      return 'https://openrouter.ai/api/v1'
    }
    return 'https://api.openai.com/v1'
  }

  private getHeaders(config: ProviderConnectionConfig): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    }
    if (config.apiKey) {
      headers['Authorization'] = `Bearer ${config.apiKey}`
    }
    return headers
  }

  async testConnection(config: ProviderConnectionConfig): Promise<ConnectionResult> {
    const endpoint = this.getEndpoint(config)
    try {
      const res = await fetch(`${endpoint}/models`, {
        method: 'GET',
        headers: this.getHeaders(config),
        signal: AbortSignal.timeout(6000)
      })

      if (res.status === 401 || res.status === 403) {
        return {
          success: false,
          message: 'Authentication failed. Please verify your API key.'
        }
      }

      if (!res.ok) {
        return {
          success: false,
          message: `Endpoint returned HTTP status ${res.status}`
        }
      }

      const data = (await res.json()) as { data?: { id: string }[] }
      const count = data.data?.length || 0
      return {
        success: true,
        message: `Connected successfully. ${count} model(s) available.`,
        modelsFound: count
      }
    } catch (err: unknown) {
      const msg = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
      return {
        success: false,
        message: `Connection failed: ${msg}`
      }
    }
  }

  async listModels(config: ProviderConnectionConfig): Promise<Model[]> {
    const endpoint = this.getEndpoint(config)
    try {
      const res = await fetch(`${endpoint}/models`, {
        method: 'GET',
        headers: this.getHeaders(config),
        signal: AbortSignal.timeout(6000)
      })
      if (!res.ok) return []
      const data = (await res.json()) as { data?: { id: string }[] }
      if (!data.data) return []

      return data.data.map((m) => ({
        id: `${this.id}:${m.id}`,
        providerId: this.id,
        modelId: m.id,
        displayName: m.id,
        source: this.isLocal ? ('local' as const) : ('cloud' as const),
        capabilities: {
          chat: true,
          streaming: true,
          vision: m.id.toLowerCase().includes('vision') || m.id.toLowerCase().includes('omni') || m.id.toLowerCase().includes('4o'),
          embeddings: m.id.toLowerCase().includes('embed'),
          tools: true,
          structuredOutput: true
        },
        available: true
      }))
    } catch {
      return []
    }
  }

  private resolveModelName(modelId?: string): string {
    if (!modelId) {
      if (this.type === 'openrouter') return 'anthropic/claude-3.5-sonnet'
      if (this.type === 'lmstudio') return 'default'
      return 'gpt-4o'
    }
    const clean = modelId.replace(/^[^:]+:/, '')
    return clean || 'gpt-4o'
  }

  async chat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): Promise<string> {
    const endpoint = this.getEndpoint(config)
    const model = this.resolveModelName(request.modelId)
    const res = await fetch(`${endpoint}/chat/completions`, {
      method: 'POST',
      headers: this.getHeaders(config),
      body: JSON.stringify({
        model,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens,
        stream: false
      }),
      signal: request.signal || AbortSignal.timeout(60000)
    })

    if (!res.ok) {
      const errText = sanitizeErrorMessage(await res.text().catch(() => ''))
      throw new Error(`API error (${res.status}): ${errText || res.statusText}`)
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    return data.choices?.[0]?.message?.content || ''
  }

  async *streamChat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): AsyncIterable<AdapterStreamChunk> {
    const endpoint = this.getEndpoint(config)
    const model = this.resolveModelName(request.modelId)
    let res: Response
    try {
      res = await fetch(`${endpoint}/chat/completions`, {
        method: 'POST',
        headers: this.getHeaders(config),
        body: JSON.stringify({
          model,
          messages: request.messages,
          temperature: request.temperature ?? 0.7,
          max_tokens: request.maxTokens,
          stream: true
        }),
        signal: request.signal
      })
    } catch (err: unknown) {
      if (isAbortError(err) || request.signal?.aborted) {
        yield { type: 'done' }
        return
      }
      throw err
    }

    if (!res.ok || !res.body) {
      const errText = sanitizeErrorMessage(await res.text().catch(() => ''))
      yield {
        type: 'error',
        error: `API error (${res.status}): ${errText || res.statusText}`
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
          if (!trimmed.startsWith('data:')) continue
          const payload = trimmed.slice(5).trim()
          if (payload === '[DONE]') {
            yield { type: 'done' }
            return
          }
          try {
            const parsed = JSON.parse(payload) as {
              choices?: { delta?: { content?: string } }[]
            }
            const chunk = parsed.choices?.[0]?.delta?.content
            if (chunk) {
              yield { type: 'text', content: chunk }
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
