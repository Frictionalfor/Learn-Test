import type {
  AIProvider,
  AdapterChatRequest,
  AdapterStreamChunk,
  ProviderConnectionConfig
} from '../AIProvider'
import type { Model, ConnectionResult } from '@shared/types/provider'
import { isAbortError, sanitizeErrorMessage } from '../../utils/errorNormalizer'

export class OllamaAdapter implements AIProvider {
  readonly id = 'ollama'
  readonly name = 'Ollama'
  readonly type = 'ollama' as const
  readonly isLocal = true

  private normalizeUrl(url: string): string {
    let ep = (url || 'http://127.0.0.1:11434').trim()
    if (!ep.startsWith('http://') && !ep.startsWith('https://')) {
      ep = `http://${ep}`
    }
    return ep.replace(/\/+$/, '')
  }

  private getCandidateEndpoints(config: ProviderConnectionConfig): string[] {
    const list: string[] = []
    if (config.endpoint) {
      list.push(this.normalizeUrl(config.endpoint))
    }
    list.push('http://127.0.0.1:11434')
    list.push('http://localhost:11434')
    return Array.from(new Set(list))
  }

  async testConnection(config: ProviderConnectionConfig): Promise<ConnectionResult> {
    const candidates = this.getCandidateEndpoints(config)
    let lastError: unknown = null

    for (const endpoint of candidates) {
      try {
        const res = await fetch(`${endpoint}/api/tags`, {
          method: 'GET',
          signal: AbortSignal.timeout(3000)
        })
        if (res.ok) {
          const data = (await res.json()) as { models?: { name: string }[] }
          const count = data.models?.length || 0
          return {
            success: true,
            message: `Connected to Ollama at ${endpoint}. ${count} local model(s) detected.`,
            modelsFound: count
          }
        }
      } catch (err) {
        lastError = err
      }
    }

    const msg = sanitizeErrorMessage(
      lastError instanceof Error ? lastError.message : String(lastError || 'Unreachable')
    )
    return {
      success: false,
      message: `Could not reach Ollama at candidate endpoints (${msg}). Ensure Ollama is running ('ollama serve').`
    }
  }

  async listModels(config: ProviderConnectionConfig): Promise<Model[]> {
    const candidates = this.getCandidateEndpoints(config)

    for (const endpoint of candidates) {
      try {
        const res = await fetch(`${endpoint}/api/tags`, {
          method: 'GET',
          signal: AbortSignal.timeout(3000)
        })
        if (!res.ok) continue

        const data = (await res.json()) as {
          models?: {
            name: string
            details?: { parameter_size?: string; family?: string }
          }[]
        }
        if (!data.models || data.models.length === 0) continue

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
            embeddings: /embed|nomic|bge|mxbai|all-minilm|e5|gte/i.test(m.name),
            tools: false,
            structuredOutput: true
          },
          available: true
        }))
      } catch {
        // try next candidate
      }
    }

    return []
  }

  async chat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): Promise<string> {
    const candidates = this.getCandidateEndpoints(config)
    let lastErr: Error | null = null

    for (const endpoint of candidates) {
      try {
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
          signal: request.signal || AbortSignal.timeout(90000)
        })

        if (!res.ok) {
          const errText = sanitizeErrorMessage(await res.text().catch(() => ''))
          throw new Error(`Ollama error (${res.status}): ${errText || res.statusText}`)
        }

        const data = (await res.json()) as { message?: { content: string } }
        return data.message?.content || ''
      } catch (err: unknown) {
        if (isAbortError(err) || request.signal?.aborted) {
          throw err
        }
        lastErr = err instanceof Error ? err : new Error(String(err))
      }
    }

    throw lastErr || new Error('Failed to reach Ollama chat endpoint')
  }

  async *streamChat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): AsyncIterable<AdapterStreamChunk> {
    const candidates = this.getCandidateEndpoints(config)
    let res: Response | null = null
    let lastErr: string = ''

    for (const endpoint of candidates) {
      try {
        const response = await fetch(`${endpoint}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: request.modelId,
            messages: request.messages,
            stream: true,
            options: {
              temperature: request.temperature ?? 0.7
            }
          }),
          signal: request.signal
        })
        if (response.ok && response.body) {
          res = response
          break
        }
        const errText = sanitizeErrorMessage(await response.text().catch(() => ''))
        lastErr = `Ollama error (${response.status}): ${errText || response.statusText}`
      } catch (err) {
        if (isAbortError(err) || request.signal?.aborted) {
          yield { type: 'done' }
          return
        }
        lastErr = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
      }
    }

    if (!res || !res.body) {
      yield {
        type: 'error',
        error: `Ollama connection failed: ${lastErr || 'Could not connect to Ollama runtime'}`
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
