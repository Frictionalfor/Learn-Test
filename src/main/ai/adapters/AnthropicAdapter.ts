import type {
  AIProvider,
  AdapterChatRequest,
  AdapterStreamChunk,
  ProviderConnectionConfig
} from '../AIProvider'
import type { Model, ConnectionResult } from '@shared/types/provider'
import { isAbortError, sanitizeErrorMessage } from '../../utils/errorNormalizer'

export class AnthropicAdapter implements AIProvider {
  readonly id = 'anthropic'
  readonly name = 'Anthropic Claude'
  readonly type = 'anthropic' as const
  readonly isLocal = false

  private getEndpoint(config: ProviderConnectionConfig): string {
    return config.endpoint ? config.endpoint.replace(/\/+$/, '') : 'https://api.anthropic.com/v1'
  }

  private getHeaders(config: ProviderConnectionConfig): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey || '',
      'anthropic-version': '2023-06-01'
    }
  }

  async testConnection(config: ProviderConnectionConfig): Promise<ConnectionResult> {
    if (!config.apiKey) {
      return { success: false, message: 'Anthropic API key is required.' }
    }

    try {
      const endpoint = this.getEndpoint(config)
      const res = await fetch(`${endpoint}/messages`, {
        method: 'POST',
        headers: this.getHeaders(config),
        body: JSON.stringify({
          model: 'claude-3-5-haiku-20241022',
          max_tokens: 1,
          messages: [{ role: 'user', content: 'test' }]
        }),
        signal: AbortSignal.timeout(6000)
      })

      if (res.status === 401) {
        return { success: false, message: 'Invalid Anthropic API key (401 Unauthorized).' }
      }

      // If we get 200 or even a rate-limit/token error, the auth succeeded
      if (res.ok || res.status === 429) {
        return {
          success: true,
          message: 'Connected successfully to Anthropic.',
          modelsFound: 2
        }
      }

      const errText = sanitizeErrorMessage(await res.text().catch(() => ''))
      return { success: false, message: `Anthropic returned status ${res.status}: ${errText}` }
    } catch (err: unknown) {
      const msg = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
      return { success: false, message: `Connection failed: ${msg}` }
    }
  }

  async listModels(_config: ProviderConnectionConfig): Promise<Model[]> {
    return [
      {
        id: 'anthropic:claude-3-5-sonnet-20241022',
        providerId: this.id,
        modelId: 'claude-3-5-sonnet-20241022',
        displayName: 'Claude 3.5 Sonnet',
        source: 'cloud' as const,
        capabilities: {
          chat: true,
          streaming: true,
          vision: true,
          embeddings: false,
          tools: true,
          structuredOutput: true
        },
        contextWindow: 200000,
        available: true
      },
      {
        id: 'anthropic:claude-3-5-haiku-20241022',
        providerId: this.id,
        modelId: 'claude-3-5-haiku-20241022',
        displayName: 'Claude 3.5 Haiku',
        source: 'cloud' as const,
        capabilities: {
          chat: true,
          streaming: true,
          vision: true,
          embeddings: false,
          tools: true,
          structuredOutput: true
        },
        contextWindow: 200000,
        available: true
      }
    ]
  }

  async chat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): Promise<string> {
    if (!config.apiKey) throw new Error('Anthropic API key is required')

    const endpoint = this.getEndpoint(config)
    const systemMsg = request.messages.find((m) => m.role === 'system')
    const userAndAssistantMsgs = request.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }))

    const res = await fetch(`${endpoint}/messages`, {
      method: 'POST',
      headers: this.getHeaders(config),
      body: JSON.stringify({
        model: request.modelId.replace(/^anthropic:/, '') || 'claude-3-5-sonnet-20241022',
        max_tokens: request.maxTokens || 4096,
        system: systemMsg?.content,
        messages: userAndAssistantMsgs,
        temperature: request.temperature ?? 0.7
      }),
      signal: request.signal || AbortSignal.timeout(60000)
    })

    if (!res.ok) {
      const errText = sanitizeErrorMessage(await res.text().catch(() => ''))
      throw new Error(`Anthropic error (${res.status}): ${errText || res.statusText}`)
    }

    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>
    }
    const textBlock = data.content?.find((b) => b.type === 'text')
    return textBlock?.text || ''
  }

  async *streamChat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): AsyncIterable<AdapterStreamChunk> {
    if (!config.apiKey) {
      yield { type: 'error', error: 'Anthropic API key is required' }
      return
    }

    const endpoint = this.getEndpoint(config)
    const systemMsg = request.messages.find((m) => m.role === 'system')
    const userAndAssistantMsgs = request.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }))

    let res: Response
    try {
      res = await fetch(`${endpoint}/messages`, {
        method: 'POST',
        headers: this.getHeaders(config),
        body: JSON.stringify({
          model: request.modelId.replace(/^anthropic:/, '') || 'claude-3-5-sonnet-20241022',
          max_tokens: request.maxTokens || 4096,
          system: systemMsg?.content,
          messages: userAndAssistantMsgs,
          temperature: request.temperature ?? 0.7,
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
        error: `Anthropic error (${res.status}): ${errText || res.statusText}`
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
          try {
            const parsed = JSON.parse(payload) as {
              type: string
              delta?: { type: string; text?: string }
            }
            if (
              parsed.type === 'content_block_delta' &&
              parsed.delta?.type === 'text_delta' &&
              parsed.delta.text
            ) {
              yield { type: 'text', content: parsed.delta.text }
            } else if (parsed.type === 'message_stop') {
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
