import React, { useState, useEffect, useRef } from 'react'
import {
  Search,
  FileText,
  Edit3,
  Layers,
  CheckSquare,
  MessageSquare,
  BarChart3,
  Download,
  X,
  ArrowRight,
  Compass,
  Timer,
  Coffee
} from 'lucide-react'
import { useWorkspaceStore } from '../core/workspaceStore'
import { usePomodoroStore } from '../features/pomodoro/store/pomodoroStore'
import type { SearchResultItem } from '@shared/types/search'
import type { NavTab } from '../layout/Sidebar'

interface CommandPaletteProps {
  isOpen: boolean
  onClose: () => void
  onNavigateTab: (tab: NavTab) => void
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigateTab
}) => {
  const { activeWorkspace } = useWorkspaceStore()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResultItem[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setResults([])
      setSelectedIndex(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [isOpen])

  // Search debouncing
  useEffect(() => {
    if (!query.trim() || !activeWorkspace) {
      setResults([])
      return
    }

    const timer = setTimeout(async () => {
      setIsLoading(true)
      try {
        const res = await window.learnTest.search.globalSearch(
          activeWorkspace.id,
          query.trim()
        )
        setResults(res)
        setSelectedIndex(0)
      } catch (err) {
        console.error('Search error:', err)
      } finally {
        setIsLoading(false)
      }
    }, 150)

    return () => clearTimeout(timer)
  }, [query, activeWorkspace])

  // Key navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose()
      return
    }

    if (results.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % results.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev - 1 + results.length) % results.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const selected = results[selectedIndex]
        if (selected) {
          handleSelectResult(selected)
        }
      }
    }
  }

  const handleSelectResult = (item: SearchResultItem) => {
    switch (item.type) {
      case 'source':
        onNavigateTab('sources')
        break
      case 'note':
        onNavigateTab('notes')
        break
      case 'flashcard':
        onNavigateTab('flashcards')
        break
      case 'test':
        onNavigateTab('tests')
        break
      case 'message':
        onNavigateTab('chat')
        break
    }
    onClose()
  }

  const handleQuickAction = (tab: NavTab) => {
    onNavigateTab(tab)
    onClose()
  }

  const handleExportBackup = async () => {
    if (!activeWorkspace) return
    try {
      const { json, filename } = await window.learnTest.export.exportWorkspace(
        activeWorkspace.id
      )
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
      onClose()
    } catch (err) {
      console.error(err)
    }
  }

  if (!isOpen) return null

  const getResultBadge = (type: string) => {
    switch (type) {
      case 'source':
        return 'SOURCE'
      case 'note':
        return 'NOTE'
      case 'flashcard':
        return 'CARD'
      case 'test':
        return 'EXAM'
      case 'message':
        return 'INQUIRY'
      default:
        return 'ITEM'
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/75 backdrop-blur-xs p-4 select-none">
      <div className="w-full max-w-xl bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl overflow-hidden flex flex-col tactile-dialog">
        {/* Search Input Masthead */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--surface-raised)]">
          <Search className="w-4 h-4 text-[var(--text-tertiary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              activeWorkspace
                ? `Search in ${activeWorkspace.name}...`
                : 'Search workspace index...'
            }
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none font-sans"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <span className="px-2 py-0.5 text-[10px] font-mono bg-[var(--canvas-subtle)] text-[var(--text-tertiary)] rounded-md border border-[var(--border-subtle)]">
            ESC
          </span>
        </div>

        {/* Results & Quick Nav List */}
        <div className="max-h-80 overflow-y-auto p-2">
          {query.trim() ? (
            results.length > 0 ? (
              <div className="space-y-1">
                <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)]">
                  MATCHING RECORDS ({results.length})
                </div>
                {results.map((r, i) => (
                  <button
                    key={`${r.type}-${r.id}`}
                    onClick={() => handleSelectResult(r)}
                    onMouseEnter={() => setSelectedIndex(i)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-left transition-all border tactile-btn ${
                      selectedIndex === i
                        ? 'bg-[var(--surface-raised)] border-[var(--accent)] text-[var(--text-primary)] shadow-xs font-medium'
                        : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <div className="flex-1 min-w-0 pr-3">
                      <div className="text-xs font-medium truncate text-[var(--text-primary)]">
                        {r.title}
                      </div>
                      {r.snippet && (
                        <div className="text-[11px] text-[var(--text-tertiary)] truncate mt-0.5 font-sans">
                          {r.snippet}
                        </div>
                      )}
                    </div>
                    <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)] shrink-0">
                      {getResultBadge(r.type)}
                    </span>
                  </button>
                ))}
              </div>
            ) : isLoading ? (
              <div className="p-8 text-center text-xs font-mono uppercase text-[var(--text-tertiary)]">
                SEARCHING WORKSPACE INDEX...
              </div>
            ) : (
              <div className="p-8 text-center text-xs font-mono uppercase text-[var(--text-tertiary)]">
                NO MATCHING RECORDS FOUND FOR "{query}".
              </div>
            )
          ) : (
            /* Fast Workspace Navigation */
            <div className="space-y-1 p-1">
              <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)]">
                WORKBENCH SECTIONS
              </div>
              {[
                { label: 'Primary Sources Catalog', icon: FileText, tab: 'sources' as NavTab, code: '01' },
                { label: 'Manuscript Study Notes', icon: Edit3, tab: 'notes' as NavTab, code: '02' },
                { label: 'Proctored Examinations', icon: CheckSquare, tab: 'tests' as NavTab, code: '03' },
                { label: 'Spaced Recall Flashcards', icon: Layers, tab: 'flashcards' as NavTab, code: '04' },
                { label: 'Knowledge Synthesizer & Deconstruction', icon: Compass, tab: 'learning' as NavTab, code: '05' },
                { label: 'Inquiry Dialogue & Footnotes', icon: MessageSquare, tab: 'chat' as NavTab, code: '06' },
                { label: 'Performance Ledger & Error Audit', icon: BarChart3, tab: 'analytics' as NavTab, code: '07' }
              ].map((act) => {
                const Icon = act.icon
                return (
                  <button
                    key={act.tab}
                    onClick={() => handleQuickAction(act.tab)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all tactile-btn"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
                      <span className="font-sans">{act.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-[var(--text-tertiary)]">{act.code}</span>
                      <ArrowRight className="w-3 h-3 text-[var(--text-tertiary)]" />
                    </div>
                  </button>
                )
              })}

              <div className="pt-2 border-t border-[var(--border-subtle)] mt-2">
                <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)]">
                  POMODORO FOCUS DESK
                </div>
                <button
                  onClick={() => {
                    usePomodoroStore.getState().setMode('focus')
                    usePomodoroStore.getState().start()
                    onClose()
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all tactile-btn cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Timer className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span className="font-sans">Start Focus Session</span>
                  </div>
                  <span className="text-[9px] text-[var(--accent)] font-mono uppercase tracking-wider">
                    POMODORO
                  </span>
                </button>

                <button
                  onClick={() => {
                    usePomodoroStore.getState().setMode('shortBreak')
                    usePomodoroStore.getState().start()
                    onClose()
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all tactile-btn cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Coffee className="w-3.5 h-3.5 text-[var(--color-local)]" />
                    <span className="font-sans">Start Short Break</span>
                  </div>
                  <span className="text-[9px] text-[var(--color-local)] font-mono uppercase tracking-wider">
                    BREAK
                  </span>
                </button>
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] mt-2">
                <button
                  onClick={handleExportBackup}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all tactile-btn"
                >
                  <div className="flex items-center gap-2.5">
                    <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span className="font-sans">Export Workspace Archive (.json)</span>
                  </div>
                  <span className="text-[10px] text-[var(--accent)] font-mono uppercase tracking-wider">
                    ARCHIVE
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Tactile Keyboard Footer */}
        <div className="px-4 py-2.5 bg-[var(--surface-raised)] border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] font-mono text-[var(--text-tertiary)]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="px-1.5 py-0.5 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                ↑↓
              </kbd>{' '}
              NAVIGATE
            </span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                ↵
              </kbd>{' '}
              SELECT
            </span>
          </div>
          <span>CTRL / CMD + K</span>
        </div>
      </div>
    </div>
  )
}
