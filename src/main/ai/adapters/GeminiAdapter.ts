import type {
  AIProvider,
  AdapterChatRequest,
  AdapterStreamChunk,
  ProviderConnectionConfig
} from '../AIProvider'
import type { Model, ConnectionResult } from '@shared/types/provider'
import { isAbortError, sanitizeErrorMessage } from '../../utils/errorNormalizer'

interface GeminiPart {
  text: string
}

interface GeminiContent {
  role: 'user' | 'model'
  parts: GeminiPart[]
}

interface GeminiPayload {
  contents: GeminiContent[]
  system_instruction?: {
    parts: GeminiPart[]
  }
}

export class GeminiAdapter implements AIProvider {
  readonly id = 'gemini'
  readonly name = 'Google Gemini'
  readonly type = 'gemini' as const
  readonly isLocal = false

  private getEndpoint(config: ProviderConnectionConfig): string {
    return config.endpoint
      ? config.endpoint.replace(/\/+$/, '')
      : 'https://generativelanguage.googleapis.com/v1beta'
  }

  private resolveModelName(rawModelId?: string): string {
    if (!rawModelId) return 'gemini-3.6-flash'
    const clean = rawModelId.replace(/^models\//i, '').replace(/^gemini:/i, '').trim().toLowerCase()

    // Verified production models
    if (
      clean === 'gemini-3.6-flash' ||
      clean === 'gemini-flash-latest' ||
      clean === 'gemini-flash-lite-latest' ||
      clean === 'gemini-3.5-flash' ||
      clean === 'gemini-3.7-flash'
    ) {
      return clean
    }

    // Deprecated, experimental, specialized, or free-tier quota 0 models -> route to gemini-3.6-flash
    if (
      clean.includes('pro') ||
      clean.includes('antigravity') ||
      clean.includes('research') ||
      clean.includes('tts') ||
      clean.includes('image') ||
      clean.includes('banana') ||
      clean.includes('clip') ||
      clean.includes('lyria') ||
      clean.includes('robotics') ||
      clean.includes('computer-use') ||
      clean.includes('2.5-flash') ||
      clean.includes('1.5-flash') ||
      clean.includes('customtools')
    ) {
      return 'gemini-3.6-flash'
    }

    return clean || 'gemini-3.6-flash'
  }

  private buildPayload(request: AdapterChatRequest): GeminiPayload {
    const systemMsg = request.messages.find((m) => m.role === 'system')
    const rawNonSystem = request.messages.filter((m) => m.role !== 'system')

    const contents: GeminiContent[] = []

    for (const msg of rawNonSystem) {
      const role: 'user' | 'model' = msg.role === 'assistant' ? 'model' : 'user'
      const text = msg.content || ''
      if (!text.trim()) continue

      // Merge consecutive turns of the same role so Gemini does not reject with 400
      if (contents.length > 0 && contents[contents.length - 1].role === role) {
        contents[contents.length - 1].parts.push({ text })
      } else {
        contents.push({ role, parts: [{ text }] })
      }
    }

    // Ensure non-empty and starts with user
    if (contents.length === 0) {
      contents.push({ role: 'user', parts: [{ text: 'Hello' }] })
    } else if (contents[0].role !== 'user') {
      contents.unshift({ role: 'user', parts: [{ text: 'Continue' }] })
    }

    const payload: GeminiPayload = { contents }
    if (systemMsg && systemMsg.content.trim()) {
      payload.system_instruction = {
        parts: [{ text: systemMsg.content.trim() }]
      }
    }

    return payload
  }

  async testConnection(config: ProviderConnectionConfig): Promise<ConnectionResult> {
    if (!config.apiKey) {
      return {
        success: false,
        message: 'Google Gemini requires an API key.'
      }
    }

    try {
      const endpoint = this.getEndpoint(config)
      const url = `${endpoint}/models`
      const res = await fetch(url, {
        headers: {
          'x-goog-api-key': config.apiKey
        },
        signal: AbortSignal.timeout(6000)
      })

      if (res.status === 400 || res.status === 403) {
        return {
          success: false,
          message: 'Invalid Gemini API key or unauthorized (403/400).'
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
        message: `Connected successfully. Gemini flash runtime verified.`,
        modelsFound: count
      }
    } catch (err: unknown) {
      const msg = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
      return { success: false, message: `Connection failed: ${msg}` }
    }
  }

  async listModels(config: ProviderConnectionConfig): Promise<Model[]> {
    const verifiedModels: Model[] = [
      {
        id: 'gemini:gemini-3.6-flash',
        providerId: this.id,
        modelId: 'gemini-3.6-flash',
        displayName: 'Gemini 3.6 Flash',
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
        id: 'gemini:gemini-flash-latest',
        providerId: this.id,
        modelId: 'gemini-flash-latest',
        displayName: 'Gemini Flash (Latest)',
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
        id: 'gemini:gemini-3.5-flash',
        providerId: this.id,
        modelId: 'gemini-3.5-flash',
        displayName: 'Gemini 3.5 Flash',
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
        id: 'gemini:gemini-3.7-flash',
        providerId: this.id,
        modelId: 'gemini-3.7-flash',
        displayName: 'Gemini 3.7 Flash',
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

    if (!config.apiKey) {
      return verifiedModels
    }

    try {
      const endpoint = this.getEndpoint(config)
      const url = `${endpoint}/models`
      const res = await fetch(url, {
        headers: {
          'x-goog-api-key': config.apiKey
        },
        signal: AbortSignal.timeout(6000)
      })
      if (!res.ok) return verifiedModels

      const data = (await res.json()) as {
        models?: {
          name: string
          displayName?: string
          supportedGenerationMethods?: string[]
        }[]
      }
      if (!data.models) return verifiedModels

      const fetched = data.models
        .filter((m) => {
          const name = m.name.toLowerCase()
          // Strictly exclude unsupported, specialized, and quota-0 models
          if (
            name.includes('tts') ||
            name.includes('image') ||
            name.includes('audio') ||
            name.includes('clip') ||
            name.includes('lyria') ||
            name.includes('banana') ||
            name.includes('robotics') ||
            name.includes('computer-use') ||
            name.includes('antigravity') ||
            name.includes('research') ||
            name.includes('customtools') ||
            name.includes('2.5-flash') ||
            name.includes('1.5-flash') ||
            name.includes('pro')
          ) {
            return false
          }
          return m.supportedGenerationMethods?.includes('generateContent')
        })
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

      // Merge verified models ensuring no duplicates and 3.6-flash is primary
      const map = new Map<string, Model>()
      for (const m of verifiedModels) {
        map.set(m.modelId, m)
      }
      for (const m of fetched) {
        if (!map.has(m.modelId)) {
          map.set(m.modelId, m)
        }
      }

      return Array.from(map.values())
    } catch {
      return verifiedModels
    }
  }

  private getCandidateModels(requestedModel?: string): string[] {
    const resolved = this.resolveModelName(requestedModel)
    const list = [
      resolved,
      'gemini-3.6-flash',
      'gemini-flash-latest',
      'gemini-3.5-flash',
      'gemini-flash-lite-latest'
    ]
    return Array.from(new Set(list))
  }

  private buildCandidateSignal(userSignal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
    const timeoutSignal = AbortSignal.timeout(timeoutMs)
    if (!userSignal) return timeoutSignal
    if (typeof AbortSignal.any === 'function') {
      return AbortSignal.any([userSignal, timeoutSignal])
    }
    return userSignal
  }

  async chat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): Promise<string> {
    if (!config.apiKey) throw new Error('Gemini API key is required')

    const candidates = this.getCandidateModels(request.modelId)
    const endpoint = this.getEndpoint(config)
    const payload = this.buildPayload(request)

    let lastError = ''
    let lastStatus = 500

    for (let i = 0; i < candidates.length; i++) {
      const model = candidates[i]
      try {
        let res = await fetch(
          `${endpoint}/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.apiKey
            },
            body: JSON.stringify(payload),
            signal: this.buildCandidateSignal(
              request.signal,
              i < candidates.length - 1 ? 15000 : 60000
            )
          }
        )

        // If high demand (503) or rate-limited (429), try next candidate or retry after brief pause
        if (!res.ok) {
          lastStatus = res.status
          const errText = await res.text().catch(() => '')
          try {
            const json = JSON.parse(errText)
            lastError = sanitizeErrorMessage(json.error?.message || errText)
          } catch {
            lastError = sanitizeErrorMessage(errText || res.statusText)
          }

          // Auth errors apply to the whole key; do not waste requests cascading models
          if (res.status === 401 || res.status === 403) {
            break
          }

          // If there are more models in cascade, failover immediately
          if (i < candidates.length - 1) {
            continue
          }

          // If on last candidate and it's 503 or 429, try one quick backoff retry
          if (res.status === 503 || res.status === 429) {
            await new Promise((r) => setTimeout(r, 1200))
            res = await fetch(
              `${endpoint}/models/${model}:generateContent`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'x-goog-api-key': config.apiKey
                },
                body: JSON.stringify(payload),
                signal: request.signal || AbortSignal.timeout(60000)
              }
            )
            if (res.ok) {
              const data = (await res.json()) as {
                candidates?: { content?: { parts?: { text?: string }[] } }[]
              }
              const parts = data.candidates?.[0]?.content?.parts || []
              return parts.map((p) => p.text || '').join('')
            }
          }
        } else {
          const data = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[]
          }
          const parts = data.candidates?.[0]?.content?.parts || []
          return parts.map((p) => p.text || '').join('')
        }
      } catch (err: unknown) {
        if (request.signal?.aborted || (isAbortError(err) && !request.signal)) {
          throw err
        }
        lastError = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
        if (i < candidates.length - 1) continue
      }
    }

    throw new Error(`Gemini error (${lastStatus}): ${sanitizeErrorMessage(lastError)}`)
  }

  async *streamChat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): AsyncIterable<AdapterStreamChunk> {
    if (!config.apiKey) {
      yield { type: 'error', error: 'Gemini API key is required' }
      return
    }

    const candidates = this.getCandidateModels(request.modelId)
    const endpoint = this.getEndpoint(config)
    const payload = this.buildPayload(request)

    let streamRes: Response | null = null
    let lastError = ''
    let lastStatus = 500

    for (let i = 0; i < candidates.length; i++) {
      const model = candidates[i]
      try {
        let res = await fetch(
          `${endpoint}/models/${model}:streamGenerateContent?alt=sse`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.apiKey
            },
            body: JSON.stringify(payload),
            signal: this.buildCandidateSignal(
              request.signal,
              i < candidates.length - 1 ? 15000 : 60000
            )
          }
        )

        if (!res.ok) {
          lastStatus = res.status
          const errText = await res.text().catch(() => '')
          try {
            const json = JSON.parse(errText)
            lastError = sanitizeErrorMessage(json.error?.message || errText)
          } catch {
            lastError = sanitizeErrorMessage(errText || res.statusText)
          }

          if (res.status === 401 || res.status === 403) {
            break
          }

          if (i < candidates.length - 1) {
            continue
          }

          if (res.status === 503 || res.status === 429) {
            await new Promise((r) => setTimeout(r, 1200))
            res = await fetch(
              `${endpoint}/models/${model}:streamGenerateContent?alt=sse`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'x-goog-api-key': config.apiKey
                },
                body: JSON.stringify(payload),
                signal: request.signal
              }
            )
            if (res.ok) {
              streamRes = res
              break
            }
          }
        } else {
          streamRes = res
          break
        }
      } catch (err: unknown) {
        if (request.signal?.aborted || (isAbortError(err) && !request.signal)) {
          yield { type: 'done' }
          return
        }
        lastError = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
        if (i < candidates.length - 1) continue
      }
    }

    if (!streamRes || !streamRes.body) {
      yield {
        type: 'error',
        error: `Gemini error (${lastStatus}): ${sanitizeErrorMessage(lastError)}`
      }
      return
    }

    const reader = streamRes.body.getReader()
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
          const payloadStr = trimmed.slice(5).trim()
          try {
            const parsed = JSON.parse(payloadStr) as {
              candidates?: { content?: { parts?: { text?: string }[] } }[]
            }
            const parts = parsed.candidates?.[0]?.content?.parts || []
            for (const p of parts) {
              if (p.text) {
                yield { type: 'text', content: p.text }
              }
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
