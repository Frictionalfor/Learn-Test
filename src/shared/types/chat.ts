import type { ErrorCategory } from './error'

export type MessageRole = 'system' | 'user' | 'assistant' | 'tool'

export interface MessageCitation {
  id: string
  messageId: string
  chunkId: string
  sourceId?: string
  sourceName?: string
  pageNumber?: number | null
  snippet?: string
  createdAt: string
}

export interface Message {
  id: string
  conversationId: string
  role: MessageRole
  content: string
  modelId?: string | null
  modelDisplayName?: string | null
  citations?: MessageCitation[]
  createdAt: string
}

export interface Conversation {
  id: string
  workspaceId: string
  title: string
  lastMessage?: string
  messageCount?: number
  createdAt: string
  updatedAt: string
}

export interface ChatRequest {
  workspaceId: string
  conversationId: string
  prompt: string
  modelId?: string
  sourceIds?: string[]
  useLocalOnly?: boolean
}

export interface ChatChunk {
  type: 'text' | 'citation' | 'error' | 'done'
  content?: string
  citation?: MessageCitation
  error?: string
  errorCategory?: ErrorCategory
  errorCode?: string
}

export interface ChatResponse {
  messageId: string
  content: string
  modelId: string
  citations: MessageCitation[]
}
