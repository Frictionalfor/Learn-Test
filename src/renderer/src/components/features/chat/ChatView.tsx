import React, { useEffect, useRef, useState } from 'react'
import {
  Send,
  Plus,
  Trash2,
  Cpu,
  Bookmark,
  ExternalLink,
  Loader2,
  Sparkles,
  Info,
  X
} from 'lucide-react'
import { useWorkspaceStore } from '../../../stores/workspaceStore'
import { useChatStore } from '../../../stores/chatStore'
import { useModelStore } from '../../../stores/modelStore'
import { useSourceStore } from '../../../stores/sourceStore'
import type { MessageCitation } from '@shared/types/chat'

export const ChatView: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const {
    conversations,
    activeConversation,
    messages,
    isStreaming,
    isLoading,
    error,
    loadConversations,
    setActiveConversation,
    createConversation,
    deleteConversation,
    sendMessage
  } = useChatStore()

  const { models, activeModelId, setActiveModelId, privacyMode } = useModelStore()
  const { selectedSourceIds, sources } = useSourceStore()

  const [input, setInput] = useState('')
  const [activeCitation, setActiveCitation] = useState<MessageCitation | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (activeWorkspace) {
      loadConversations(activeWorkspace.id)
    }
  }, [activeWorkspace])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!input.trim() || isStreaming || !activeWorkspace) return

    const prompt = input.trim()
    setInput('')
    await sendMessage(
      activeWorkspace.id,
      prompt,
      activeModelId || undefined,
      selectedSourceIds.length > 0 ? selectedSourceIds : undefined,
      privacyMode
    )
  }

  return (
    <div className="h-full flex overflow-hidden">
      {/* Conversation Thread Sidebar */}
      <div className="w-60 border-r border-slate-800 bg-slate-900/30 flex flex-col p-3 shrink-0">
        <button
          onClick={() => activeWorkspace && createConversation(activeWorkspace.id)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white rounded-lg transition-colors shadow mb-3"
        >
          <Plus className="w-3.5 h-3.5" />
          New Chat
        </button>

        <div className="flex-1 overflow-y-auto space-y-1">
          {conversations.map((conv) => {
            const isActive = activeConversation?.id === conv.id
            return (
              <div
                key={conv.id}
                onClick={() => setActiveConversation(conv)}
                className={`group flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer text-xs transition-colors ${
                  isActive
                    ? 'bg-slate-800 text-slate-100 font-medium'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <span className="truncate pr-1">{conv.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    if (activeWorkspace && confirm('Delete this conversation?')) {
                      deleteConversation(conv.id, activeWorkspace.id)
                    }
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 rounded transition-opacity"
                  title="Delete chat"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Main Chat Thread */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-950">
        {/* Messages Scroller */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
          {isLoading && messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500 text-sm gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
              Loading messages...
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shadow-xl mb-4">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-200">
                Ask anything about your workspace
              </h3>
              <p className="text-xs text-slate-400 max-w-md mt-1.5 leading-relaxed">
                {sources.length > 0
                  ? `Learn&Test will search across ${sources.length} indexed document(s) and provide answers with verifiable citations.`
                  : 'Import documents in the Sources tab to enable source-grounded learning with citations.'}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user'
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-2xl px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                      isUser
                        ? 'bg-blue-600 text-white rounded-br-sm'
                        : 'bg-slate-900 border border-slate-800 text-slate-200 rounded-bl-sm'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>

                    {/* Citations List */}
                    {!isUser && msg.citations && msg.citations.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex flex-wrap gap-1.5 items-center">
                        <span className="text-[11px] text-slate-400 font-medium mr-1 flex items-center gap-1">
                          <Bookmark className="w-3 h-3 text-blue-400" /> Sources:
                        </span>
                        {msg.citations.map((c, idx) => (
                          <button
                            key={c.id || idx}
                            onClick={() => setActiveCitation(c)}
                            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700/80 border border-slate-700/60 text-[11px] text-blue-300 transition-colors"
                          >
                            <span>{c.sourceName || 'Source'}</span>
                            {c.pageNumber && (
                              <span className="text-slate-400 text-[10px]">
                                p.{c.pageNumber}
                              </span>
                            )}
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Message Metadata */}
                  <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-slate-500">
                    {!isUser && msg.modelDisplayName && (
                      <span className="flex items-center gap-1">
                        <Cpu className="w-3 h-3 text-indigo-400" />
                        {msg.modelDisplayName}
                      </span>
                    )}
                    <span>
                      {new Date(msg.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                </div>
              )
            })
          )}
          {error && (
            <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300 flex items-start gap-2">
              <Info className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/40 backdrop-blur">
          <form onSubmit={handleSend} className="max-w-4xl mx-auto space-y-2">
            <div className="flex items-center justify-between text-xs px-1 text-slate-400">
              <div className="flex items-center gap-2">
                <span className="text-[11px]">Model:</span>
                <select
                  value={activeModelId || ''}
                  onChange={(e) => setActiveModelId(e.target.value || null)}
                  className="bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  {models
                    .filter((m) => !privacyMode || m.source === 'local')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName} ({m.source})
                      </option>
                    ))}
                  {models.length === 0 && <option value="">No models registered</option>}
                </select>
              </div>

              {selectedSourceIds.length > 0 && (
                <span className="text-[11px] text-blue-400 font-medium">
                  {selectedSourceIds.length} source(s) filtered in RAG
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl p-1.5 focus-within:border-blue-500/80 transition-colors shadow-inner">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isStreaming
                    ? 'AI is generating response...'
                    : 'Ask a question, request a summary, or quiz a concept...'
                }
                disabled={isStreaming}
                className="flex-1 px-3 py-2 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!input.trim() || isStreaming}
                className="p-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:hover:bg-blue-600 text-white transition-colors"
                title="Send Message"
              >
                {isStreaming ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Citation Detail Modal */}
      {activeCitation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-semibold text-slate-100">
                  {activeCitation.sourceName}
                  {activeCitation.pageNumber && ` (Page ${activeCitation.pageNumber})`}
                </h3>
              </div>
              <button
                onClick={() => setActiveCitation(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 p-3 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-300 leading-relaxed max-h-60 overflow-y-auto">
              {activeCitation.snippet}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setActiveCitation(null)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
