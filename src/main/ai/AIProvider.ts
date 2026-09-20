import type {
  ProviderType,
  Model,
  ConnectionResult
} from '@shared/types/provider'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AdapterChatRequest {
  modelId: string
  messages: ChatMessage[]
  temperature?: number
  maxTokens?: number
  signal?: AbortSignal
}

export interface AdapterStreamChunk {
  type: 'text' | 'done' | 'error'
  content?: string
  error?: string
}

export interface ProviderConnectionConfig {
  endpoint?: string | null
  apiKey?: string | null
}

export interface AIProvider {
  readonly id: string
  readonly name: string
  readonly type: ProviderType
  readonly isLocal: boolean

  testConnection(config: ProviderConnectionConfig): Promise<ConnectionResult>
  listModels(config: ProviderConnectionConfig): Promise<Model[]>
  chat(request: AdapterChatRequest, config: ProviderConnectionConfig): Promise<string>
  streamChat(
    request: AdapterChatRequest,
    config: ProviderConnectionConfig
  ): AsyncIterable<AdapterStreamChunk>
}
