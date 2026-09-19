import { create } from 'zustand'
import type { Conversation, Message, MessageCitation } from '@shared/types/chat'

interface ChatState {
  conversations: Conversation[]
  activeConversation: Conversation | null
  messages: Message[]
  isStreaming: boolean
  isLoading: boolean
  error: string | null

  loadConversations: (workspaceId: string) => Promise<void>
  setActiveConversation: (conversation: Conversation | null) => Promise<void>
  createConversation: (workspaceId: string, title?: string) => Promise<Conversation>
  deleteConversation: (id: string, workspaceId: string) => Promise<void>
  loadMessages: (conversationId: string) => Promise<void>
  sendMessage: (
    workspaceId: string,
    prompt: string,
    modelId?: string,
    sourceIds?: string[],
    useLocalOnly?: boolean
  ) => Promise<void>
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations: [],
  activeConversation: null,
  messages: [],
  isStreaming: false,
  isLoading: false,
  error: null,

  loadConversations: async (workspaceId: string) => {
    set({ isLoading: true, error: null })
    try {
      const list = await window.learnTest.chat.listConversations(workspaceId)
      set({ conversations: list })
      if (!get().activeConversation && list.length > 0) {
        await get().setActiveConversation(list[0])
      } else if (list.length === 0) {
        set({ activeConversation: null, messages: [] })
      }
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  setActiveConversation: async (conversation) => {
    set({ activeConversation: conversation, messages: [] })
    if (conversation) {
      await get().loadMessages(conversation.id)
    }
  },

  createConversation: async (workspaceId, title) => {
    set({ isLoading: true, error: null })
    try {
      const conv = await window.learnTest.chat.createConversation(
        workspaceId,
        title || 'New Chat'
      )
      const list = await window.learnTest.chat.listConversations(workspaceId)
      set({ conversations: list, activeConversation: conv, messages: [] })
      return conv
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
      throw err
    } finally {
      set({ isLoading: false })
    }
  },

  deleteConversation: async (id, workspaceId) => {
    try {
      await window.learnTest.chat.deleteConversation(id)
      const list = await window.learnTest.chat.listConversations(workspaceId)
      const next = list.length > 0 ? list[0] : null
      set({ conversations: list })
      await get().setActiveConversation(next)
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  loadMessages: async (conversationId: string) => {
    try {
      const msgs = await window.learnTest.chat.listMessages(conversationId)
      set({ messages: msgs })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  sendMessage: async (
    workspaceId,
    prompt,
    modelId,
    sourceIds,
    useLocalOnly
  ) => {
    let conv = get().activeConversation
    if (!conv) {
      conv = await get().createConversation(workspaceId, prompt.slice(0, 30))
    }

    const convId = conv.id
    const tempUserMsg: Message = {
      id: `temp-user-${Date.now()}`,
      conversationId: convId,
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString()
    }

    const tempAssistantMsg: Message = {
      id: `temp-assistant-${Date.now()}`,
      conversationId: convId,
      role: 'assistant',
      content: '',
      citations: [],
      createdAt: new Date().toISOString()
    }

    set((state) => ({
      messages: [...state.messages, tempUserMsg, tempAssistantMsg],
      isStreaming: true,
      error: null
    }))

    const pendingCitations: MessageCitation[] = []

    try {
      await new Promise<void>((resolve, reject) => {
        const unsubscribe = window.learnTest.chat.streamMessage(
          {
            workspaceId,
            conversationId: convId,
            prompt,
            modelId,
            sourceIds,
            useLocalOnly
          },
          (chunk) => {
            if (chunk.type === 'citation' && chunk.citation) {
              pendingCitations.push(chunk.citation)
              set((state) => ({
                messages: state.messages.map((m) =>
                  m.id === tempAssistantMsg.id
                    ? { ...m, citations: [...pendingCitations] }
                    : m
                )
              }))
            } else if (chunk.type === 'text' && chunk.content) {
              set((state) => ({
                messages: state.messages.map((m) =>
                  m.id === tempAssistantMsg.id
                    ? { ...m, content: m.content + chunk.content }
                    : m
                )
              }))
            } else if (chunk.type === 'error') {
              unsubscribe()
              reject(new Error(chunk.error || 'Streaming error'))
            } else if (chunk.type === 'done') {
              unsubscribe()
              resolve()
            }
          }
        )
      })

      // Reload official messages with DB IDs
      await get().loadMessages(convId)
      await get().loadConversations(workspaceId)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
      // Reload messages to clean up any partial state
      await get().loadMessages(convId)
    } finally {
      set({ isStreaming: false })
    }
  }
}))
