import React, { useEffect, useRef, useState } from 'react'
import {
  Send,
  Plus,
  Trash2,
  Cpu,
  Bookmark,
  ExternalLink,
  Loader2,
  Info,
  X,
  MessageSquare,
  Search,
  Copy,
  Check,
  ChevronDown,
  Layers,
  BookOpen
} from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useChatStore } from '../store/chatStore'
import { useModelStore } from '../../../core/modelStore'
import { useSourceStore } from '../../sources/store/sourceStore'
import type { MessageCitation } from '@shared/types/chat'
import { Prose } from '../../../common/Prose'
import { TroubleshootingView } from './TroubleshootingView'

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
  const [filterQuery, setFilterQuery] = useState('')
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null)
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false)
  const [activeMode, setActiveMode] = useState<'chat' | 'troubleshooting'>('chat')

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (activeWorkspace) {
      loadConversations(activeWorkspace.id)
    }
  }, [activeWorkspace])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  // Auto-resize textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`
    }
  }, [input])

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    if (!input.trim() || isStreaming || !activeWorkspace) return

    const prompt = input.trim()
    setInput('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }

    await sendMessage(
      activeWorkspace.id,
      prompt,
      activeModelId || undefined,
      selectedSourceIds.length > 0 ? selectedSourceIds : undefined,
      privacyMode
    )
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedMsgId(id)
    setTimeout(() => setCopiedMsgId(null), 2000)
  }

  const activeModel = models.find((m) => m.id === activeModelId)
  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(filterQuery.toLowerCase())
  )

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--canvas)]">
      <div role="tablist" aria-label="Chat tools" className="flex h-11 shrink-0 items-center gap-1 border-b border-[var(--border-subtle)] bg-[var(--surface)] px-4">
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'chat'}
          onClick={() => setActiveMode('chat')}
          className={`rounded-md px-3 py-1.5 text-xs ${activeMode === 'chat' ? 'bg-[var(--surface-raised)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'}`}
        >
          Chat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeMode === 'troubleshooting'}
          onClick={() => setActiveMode('troubleshooting')}
          className={`rounded-md px-3 py-1.5 text-xs ${activeMode === 'troubleshooting' ? 'bg-[var(--surface-raised)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'}`}
        >
          Troubleshoot
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden">
        {activeMode === 'troubleshooting' ? (
          activeWorkspace
            ? <TroubleshootingView workspaceId={activeWorkspace.id} />
            : <div className="p-8 text-sm text-[var(--text-secondary)]">Select a workspace to begin an investigation.</div>
        ) : (
    <div className="h-full flex overflow-hidden select-none bg-[var(--canvas)]">
      {/* Dialogue Catalog Sidebar */}
      <div className="w-68 border-r border-[var(--border-subtle)] bg-[var(--surface)] flex flex-col shrink-0">
        {/* Header */}
        <div className="p-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] tracking-wider uppercase text-[var(--text-tertiary)]">
              DIALOGUES
            </span>
            <span className="px-1.5 py-0.2 rounded-full bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] font-mono text-[10px] text-[var(--text-secondary)]">
              {conversations.length}
            </span>
          </div>
          <button
            onClick={() => activeWorkspace && createConversation(activeWorkspace.id)}
            className="flex items-center gap-1 px-2.5 py-1 bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] rounded-md text-[11px] font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
          >
            <Plus className="w-3 h-3 text-[var(--accent)]" />
            New
          </button>
        </div>

        {/* Filter Input */}
        {conversations.length > 5 && (
          <div className="p-2 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-md text-xs">
              <Search className="w-3 h-3 text-[var(--text-tertiary)]" />
              <input
                type="text"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Search transcripts..."
                className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none font-sans"
              />
            </div>
          </div>
        )}

        {/* Dialogue List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-[var(--text-tertiary)] font-mono text-[11px] space-y-2">
              <MessageSquare className="w-6 h-6 mx-auto stroke-1 opacity-40" />
              <div>NO DIALOGUES</div>
              <p className="text-[10px] font-sans">Start an inquiry below to begin a grounded study session.</p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isActive = activeConversation?.id === conv.id
              return (
                <div
                  key={conv.id}
                  onClick={() => setActiveConversation(conv)}
                  className={`group relative flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer text-xs transition-all border tactile-btn ${
                    isActive
                      ? 'bg-[var(--surface-raised)] border-[var(--border-strong)] text-[var(--text-primary)] font-medium shadow-xs'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 pr-1">
                    <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[var(--accent)]' : 'text-[var(--text-tertiary)]'}`} />
                    <span className="truncate text-[12px] font-sans">{conv.title}</span>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      if (activeWorkspace && confirm('Permanently delete this inquiry transcript?')) {
                        deleteConversation(conv.id, activeWorkspace.id)
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[var(--canvas-subtle)] text-[var(--text-tertiary)] hover:text-[var(--color-danger)] transition-all shrink-0"
                    title="Delete transcript"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Main Conversation & Inquiry Stage */}
      <div className="flex-1 flex flex-col min-w-0 bg-[var(--canvas)]">
        {/* Top Context Subheader */}
        <div className="h-10 px-6 border-b border-[var(--border-subtle)] bg-[var(--surface)]/70 backdrop-blur-xs flex items-center justify-between text-xs shrink-0 font-mono text-[var(--text-tertiary)]">
          <div className="flex items-center gap-2 truncate">
            <span className="text-[var(--text-primary)] font-medium font-serif truncate max-w-xs">
              {activeConversation ? activeConversation.title : 'New Inquiry Dialogue'}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {sources.length > 0 && (
              <span className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <BookOpen className="w-3 h-3 text-[var(--accent)]" />
                <span>{selectedSourceIds.length > 0 ? `${selectedSourceIds.length} source(s) focused` : `${sources.length} sources grounded`}</span>
              </span>
            )}
          </div>
        </div>

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
          {isLoading && messages.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[var(--text-tertiary)] font-mono text-xs gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
              LOADING TRANSCRIPT ENTRIES...
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 max-w-xl mx-auto">
              <div className="w-12 h-12 rounded-md border border-[var(--border-default)] bg-[var(--surface)] flex items-center justify-center text-[var(--accent)] mb-4 shadow-xs tactile-surface">
                <BookOpen className="w-6 h-6 stroke-1.5" />
              </div>
              <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)]">
                Grounded Research & Synthesis
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed font-sans max-w-md">
                {sources.length > 0
                  ? `Inquiries are cross-referenced across ${sources.length} indexed primary documents with verifiable page citations.`
                  : 'Import primary documents in the Sources tab to ground answers with verified page and passage citations.'}
              </p>

              <div className="mt-6 flex flex-wrap gap-2 justify-center max-w-lg">
                {[
                  'Summarize key principles of the primary documents',
                  'What are the core technical trade-offs described?',
                  'Extract key definitions and formulas from the text',
                  'Compare methodologies referenced in the research'
                ].map((suggestion, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setInput(suggestion)
                      textareaRef.current?.focus()
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-raised)] border border-[var(--border-default)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all text-left font-mono tactile-btn cursor-pointer shadow-xs"
                  >
                    → {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user'
              const resolvedModel = models.find((m) => m.id === msg.modelId)
              const modelLabel = resolvedModel ? resolvedModel.displayName : (msg.modelId || 'AI Assistant')

              return (
                <div key={msg.id} className="max-w-3xl mx-auto w-full">
                  {isUser ? (
                    <div className="flex flex-col items-end">
                      <div className="max-w-2xl bg-[var(--surface-raised)] border border-[var(--border-default)] rounded-lg p-4 shadow-xs tactile-surface">
                        <div className="flex items-center justify-between gap-4 mb-1.5 font-mono text-[10px] tracking-wider uppercase text-[var(--text-tertiary)]">
                          <span className="font-semibold text-[var(--accent)]">You</span>
                          <span>
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <div className="text-[13.5px] text-[var(--text-primary)] font-sans leading-relaxed whitespace-pre-wrap selection:bg-[var(--accent)] selection:text-white">
                          {msg.content}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[var(--surface)] border border-[var(--border-default)] rounded-lg p-5 shadow-sm tactile-surface space-y-3">
                      {/* Model & Header */}
                      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] text-[10px] font-mono tracking-wider uppercase text-[var(--text-tertiary)]">
                        <div className="flex items-center gap-2">
                          <span className="p-1 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-[var(--accent)]">
                            <Cpu className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-[var(--text-primary)] font-semibold font-sans text-xs">
                            {modelLabel}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => copyToClipboard(msg.content, msg.id)}
                            className="flex items-center gap-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                            title="Copy response"
                          >
                            {copiedMsgId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-[var(--color-success)]" />
                                <span className="text-[var(--color-success)]">COPIED</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>COPY</span>
                              </>
                            )}
                          </button>
                          <span>
                            {new Date(msg.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                      </div>

                      {/* Content */}
                      <div className="font-serif text-[14.5px] leading-relaxed text-[var(--text-primary)] selection:bg-[var(--accent)] selection:text-white prose-chat">
                        <Prose content={msg.content} />
                        {isStreaming && msg.id.startsWith('temp-assistant') && (
                          <span className="inline-block w-2 h-4 bg-[var(--accent)] animate-pulse ml-0.5 align-middle" />
                        )}
                      </div>

                      {/* Verified Primary Citations */}
                      {msg.citations && msg.citations.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-2">
                          <div className="font-mono text-[10px] tracking-wider uppercase text-[var(--text-tertiary)] flex items-center gap-1.5">
                            <Bookmark className="w-3 h-3 text-[var(--accent)]" />
                            <span>VERIFIED PRIMARY SOURCE CITATIONS</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {msg.citations.map((c, idx) => (
                              <button
                                key={c.id || idx}
                                onClick={() => setActiveCitation(c)}
                                 className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[var(--canvas-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all tactile-btn group cursor-pointer"
                              >
                                <span className="text-[var(--accent)] font-semibold">[{idx + 1}]</span>
                                <span className="truncate max-w-[190px] font-sans font-medium">{c.sourceName || 'Document'}</span>
                                {c.pageNumber && (
                                  <span className="text-[var(--text-tertiary)] text-[10px] bg-[var(--surface)] px-1 py-0.2 rounded border border-[var(--border-subtle)]">
                                    p. {c.pageNumber}
                                  </span>
                                )}
                                <ExternalLink className="w-2.5 h-2.5 opacity-50 group-hover:opacity-100" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}

          {error && (
            <div className="max-w-3xl mx-auto p-3.5 bg-red-950/20 border border-[var(--color-danger)] rounded-md text-xs font-mono text-[var(--color-danger)] flex items-start gap-2.5 shadow-sm">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-semibold uppercase tracking-wider">Inquiry Exception</div>
                <div>{error}</div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Modern Prompt Composer Dock */}
        <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--surface)]">
          <div className="max-w-3xl mx-auto">
            <div className="relative bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg shadow-sm focus-within:border-[var(--accent)] focus-within:ring-1 focus-within:ring-[var(--accent)]/30 transition-all tactile-surface p-2.5">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isStreaming
                    ? 'Synthesizing response and primary citations...'
                    : 'Ask an inquiry or verify a concept... (↵ to send, ⇧↵ for newline)'
                }
                disabled={isStreaming}
                rows={1}
                className="w-full px-2 py-1 bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none resize-none font-sans leading-relaxed disabled:opacity-50 min-h-[40px] max-h-[160px]"
              />

              {/* Composer Controls Bar */}
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]/70 mt-1">
                {/* Left: Model & Source selector chips */}
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
                    >
                      <Cpu className="w-3 h-3 text-[var(--accent)]" />
                      <span className="max-w-[130px] truncate">{activeModel?.displayName || 'Select Model'}</span>
                      <ChevronDown className="w-3 h-3 opacity-60" />
                    </button>

                    {/* Fast Model Switcher Dropdown */}
                    {isModelDropdownOpen && (
                       <div className="absolute bottom-full left-0 mb-2 w-64 bg-[var(--surface)] border border-[var(--border-strong)] rounded-md shadow-2xl p-1.5 z-40 tactile-dialog font-sans">
                        <div className="px-2.5 py-1 text-[10px] font-mono uppercase text-[var(--text-tertiary)] border-b border-[var(--border-subtle)] mb-1">
                          ACTIVE ENGINE
                        </div>
                        <div className="max-h-56 overflow-y-auto space-y-0.5">
                          {models
                            .filter((m) => !privacyMode || m.source === 'local')
                            .map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setActiveModelId(m.id)
                                  setIsModelDropdownOpen(false)
                                }}
                                 className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors text-left cursor-pointer ${
                                  m.id === activeModelId
                                    ? 'bg-[var(--accent)] text-white font-medium'
                                    : 'hover:bg-[var(--surface-hover)] text-[var(--text-primary)]'
                                }`}
                              >
                                <span className="truncate max-w-[170px]">{m.displayName}</span>
                                <span className="text-[9px] font-mono uppercase opacity-70">
                                  {m.source}
                                </span>
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {selectedSourceIds.length > 0 && (
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--accent)]/10 text-[var(--accent)] text-[10px] font-mono border border-[var(--accent)]/30">
                      <Layers className="w-2.5 h-2.5" />
                      {selectedSourceIds.length} filtered
                    </span>
                  )}
                </div>

                {/* Right: Submit Button & Hints */}
                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline text-[10px] font-mono text-[var(--text-tertiary)]">
                    ↵ send
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSend()}
                    disabled={!input.trim() || isStreaming}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-white text-xs font-mono uppercase tracking-wider transition-all tactile-btn cursor-pointer shadow-xs disabled:cursor-not-allowed"
                    title="Send inquiry"
                  >
                    {isStreaming ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <span>Submit</span>
                        <Send className="w-3 h-3" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Academic Citation Inspection Modal */}
      {activeCitation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-6 tactile-dialog space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[var(--accent)]" />
                <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--text-primary)]">
                  {activeCitation.sourceName}
                  {activeCitation.pageNumber && ` [Page ${activeCitation.pageNumber}]`}
                </h3>
              </div>
              <button
                onClick={() => setActiveCitation(null)}
                className="p-1.5 rounded text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-md text-xs font-mono text-[var(--text-primary)] leading-relaxed max-h-72 overflow-y-auto">
              {activeCitation.snippet}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setActiveCitation(null)}
                className="px-4 py-1.5 bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] border border-[var(--border-default)] rounded transition-all tactile-btn cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
        )}
      </div>
    </div>
  )
}
