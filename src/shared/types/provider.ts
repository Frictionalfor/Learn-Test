export type ProviderType =
  | 'openai'
  | 'gemini'
  | 'anthropic'
  | 'openrouter'
  | 'ollama'
  | 'lmstudio'
  | 'custom'

export type ModelSource = 'cloud' | 'local' | 'custom'

export interface ModelCapabilities {
  chat: boolean
  streaming: boolean
  vision: boolean
  embeddings: boolean
  tools: boolean
  structuredOutput: boolean
}

export interface Model {
  id: string
  providerId: string
  modelId: string
  displayName: string
  source: ModelSource
  capabilities: ModelCapabilities
  contextWindow?: number
  available: boolean
  createdAt?: string
  updatedAt?: string
}

export interface Provider {
  id: string
  name: string
  type: ProviderType
  endpoint?: string | null
  enabled: boolean
  isLocal: boolean
  hasCredential?: boolean
  createdAt: string
  updatedAt: string
}

export interface Credential {
  id: string
  providerId: string
  name: string
  maskedKey: string
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface HealthStatus {
  status: 'connected' | 'unavailable' | 'auth_failed' | 'rate_limited' | 'unknown'
  message?: string
  latencyMs?: number
}

export interface ConnectionResult {
  success: boolean
  message: string
  modelsFound?: number
}

export interface SaveCredentialDTO {
  providerId: string
  name: string
  apiKey: string
  isDefault?: boolean
}

export interface ConfigureProviderDTO {
  id?: string
  name: string
  type: ProviderType
  endpoint?: string
  enabled?: boolean
}
