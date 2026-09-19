import type {
  AIProvider,
  AdapterChatRequest,
  AdapterStreamChunk,
  ProviderConnectionConfig
} from '../AIProvider'
import type { Model, ConnectionResult } from '@shared/types/provider'

export class GeminiAdapter implements AIProvider {
  readonly id = 'gemini'
  readonly name = 'Google Gemini'
  readonly type = 'gemini' as const
  readonly isLocal = false

  async testConnection(config: ProviderConnectionConfig): Promise<ConnectionResult> {
    if (!config.apiKey) {
      return {
        success: false,
        message: 'Google Gemini requires an API key.'
      }
    }

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${config.apiKey}`
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) })

      if (res.status === 400 || res.status === 403) {
        return {
          success: false,
          message: 'Invalid Gemini API key or unauthorized.'
        }
      }

      if (!res.ok) {
        return {
          success: false,
          message: `Gemini API returned status ${res.status}`
        }
      }

      const data = (await res.json()) as { models?: { name: string }[] }
      const count = data.models?.length || 0
      return {
        success: true,
        message: `Connected successfully. ${count} Gemini model(s) available.`,
        modelsFound: count
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      return { success: false, message: `Connection failed: ${msg}` }
    }
  }

  async listModels(config: ProviderConnectionConfig): Promise<Model[]> {
    if (!config.apiKey) {
      // Default offline list of standard Gemini models
      return [
        {
          id: 'gemini:gemini-2.5-flash',
          providerId: this.id,
          modelId: 'gemini-2.5-flash',
          displayName: 'Gemini 2.5 Flash',
          source: 'cloud' as const,
          capabilities: {
            chat: true,
            streaming: true,
            vision: true,
            embeddings: false,
            tools: true,
            structuredOutput: true
          },
          available: true
        },
        {
          id: 'gemini:gemini-2.5-pro',
          providerId: this.id,
          modelId: 'gemini-2.5-pro',
          displayName: 'Gemini 2.5 Pro',
          source: 'cloud' as const,
          capabilities: {
            chat: true,
            streaming: true,
            vision: true,
            embeddings: false,
            tools: true,
            structuredOutput: true
          },
          available: true
        }
      ]
    }

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${config.apiKey}`
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) })
      if (!res.ok) return []
      const data = (await res.json()) as {
        models?: {
          name: string
          displayName?: string
          supportedGenerationMethods?: string[]
        }[]
      }
      if (!data.models) return []

      return data.models
        .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
        .map((m) => {
          const modelId = m.name.replace(/^models\//, '')
          return {
            id: `gemini:${modelId}`,
            providerId: this.id,
            modelId,
            displayName: m.displayName || modelId,
            source: 'cloud' as const,
            capabilities: {
              chat: true,
              streaming: true,
              vision: true,
              embeddings: false,
              tools: true,
              structuredOutput: true
            },
            available: true
          }
        })
    } catch {
      return []
    }
  }

  async chat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): Promise<string> {
    if (!config.apiKey) throw new Error('Gemini API key is required')

    const cleanModel = request.modelId.replace(/^models\//, '')
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:generateContent?key=${config.apiKey}`

    // Map messages
    const contents = request.messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }))

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents }),
      signal: AbortSignal.timeout(60000)
    })

    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      throw new Error(`Gemini error (${res.status}): ${errText || res.statusText}`)
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    return data.candidates?.[0]?.content?.parts?.[0]?.text || ''
  }

  async *streamChat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): AsyncIterable<AdapterStreamChunk> {
    if (!config.apiKey) {
      yield { type: 'error', error: 'Gemini API key is required' }
      return
    }

    const cleanModel = request.modelId.replace(/^models\//, '')
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${cleanModel}:streamGenerateContent?alt=sse&key=${config.apiKey}`

    const contents = request.messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }))

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents })
    })

    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => '')
      yield {
        type: 'error',
        error: `Gemini error (${res.status}): ${errText || res.statusText}`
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
              candidates?: { content?: { parts?: { text?: string }[] } }[]
            }
            const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text
            if (text) {
              yield { type: 'text', content: text }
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
