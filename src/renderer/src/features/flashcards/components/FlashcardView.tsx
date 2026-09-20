import React, { useEffect, useState } from 'react'
import {
  Plus,
  Play,
  Trash2,
  RotateCw,
  Check,
  X as XIcon,
  Loader2,
  X,
  Layers,
  Search
} from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useFlashcardStore } from '../store/flashcardStore'
import { useSourceStore } from '../../sources/store/sourceStore'
import { useModelStore } from '../../../core/modelStore'

export const FlashcardView: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const { activeModelId } = useModelStore()
  const {
    flashcards,
    isLoading,
    isGenerating,
    error,
    loadFlashcards,
    createFlashcard,
    generateFlashcards,
    reviewFlashcard,
    deleteFlashcard
  } = useFlashcardStore()

  const { sources } = useSourceStore()

  // Modals
  const [isGenModalOpen, setIsGenModalOpen] = useState(false)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isPracticeOpen, setIsPracticeOpen] = useState(false)

  // Form states
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(6)
  const [selectedSources, setSelectedSources] = useState<string[]>([])
  const [manualFront, setManualFront] = useState('')
  const [manualBack, setManualBack] = useState('')

  // Search filter
  const [searchQuery, setSearchQuery] = useState('')

  // Practice session state
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)

  useEffect(() => {
    if (activeWorkspace) {
      loadFlashcards(activeWorkspace.id)
    }
  }, [activeWorkspace])

  // Keyboard navigation for active recall practice session
  useEffect(() => {
    if (!isPracticeOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setIsFlipped((prev) => !prev)
      } else if (e.key === '1') {
        e.preventDefault()
        handleReviewAnswer(false)
      } else if (e.key === '2') {
        e.preventDefault()
        handleReviewAnswer(true)
      } else if (e.key === 'Escape') {
        setIsPracticeOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPracticeOpen, currentIndex, isFlipped, flashcards])

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace || isGenerating) return
    try {
      await generateFlashcards({
        workspaceId: activeWorkspace.id,
        topic: topic.trim() || 'Core Concepts',
        count,
        sourceIds: selectedSources.length > 0 ? selectedSources : undefined,
        modelId: activeModelId || undefined
      })
      setIsGenModalOpen(false)
      setTopic('')
    } catch {}
  }

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace || !manualFront.trim() || !manualBack.trim()) return
    await createFlashcard({
      workspaceId: activeWorkspace.id,
      front: manualFront.trim(),
      back: manualBack.trim()
    })
    setIsAddModalOpen(false)
    setManualFront('')
    setManualBack('')
  }

  const handleReviewAnswer = async (isCorrect: boolean) => {
    if (!flashcards[currentIndex]) return
    await reviewFlashcard({
      flashcardId: flashcards[currentIndex].id,
      isCorrect
    })
    setIsFlipped(false)
    if (currentIndex + 1 < flashcards.length) {
      setCurrentIndex((prev) => prev + 1)
    } else {
      setIsPracticeOpen(false)
      setCurrentIndex(0)
    }
  }

  const filteredCards = flashcards.filter(
    (f) =>
      f.front.toLowerCase().includes(searchQuery.toLowerCase()) ||
      f.back.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const totalMastered = flashcards.filter((f) => f.correctCount > 0).length

  return (
    <div className="h-full flex flex-col p-6 md:p-8 overflow-y-auto select-none bg-[var(--canvas)]">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-md bg-[var(--surface-raised)] text-[var(--text-tertiary)] border border-[var(--border-subtle)]">
              SPACED RETRIEVAL
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] font-serif">
            Active Recall &amp; Index Decks
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-sans max-w-xl">
            Heavyweight tactile index cards compiled from your workspace materials for deliberate spaced recall and rapid concept drills.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {flashcards.length > 0 && (
            <button
              onClick={() => {
                setCurrentIndex(0)
                setIsFlipped(false)
                setIsPracticeOpen(true)
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer shadow-xs"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Drill Deck ({flashcards.length})</span>
            </button>
          )}

          <button
            onClick={() => setIsGenModalOpen(true)}
            disabled={!activeWorkspace || isGenerating}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] disabled:opacity-50 text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>Synthesize</span>
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            disabled={!activeWorkspace}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            <span>Manual Card</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3.5 bg-red-950/20 border border-[var(--color-danger)] rounded-md text-xs font-mono text-[var(--color-danger)]">
          {error}
        </div>
      )}

      {/* Metrics & Filter Bar */}
      {flashcards.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-[var(--border-default)] border border-[var(--border-default)] rounded-md overflow-hidden tactile-surface">
            <div className="bg-[var(--surface)] p-3 flex items-center justify-between">
              <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase">TOTAL CARDS</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">{flashcards.length}</span>
            </div>
            <div className="bg-[var(--surface)] p-3 flex items-center justify-between">
              <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase">MASTERED</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--color-success)]">{totalMastered}</span>
            </div>
            <div className="bg-[var(--surface)] p-3 flex items-center justify-between">
              <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase">RETENTION RATE</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--accent)]">
                {flashcards.length > 0 ? Math.round((totalMastered / flashcards.length) * 100) : 0}%
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--text-tertiary)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search index cards by term or concept..."
                className="w-full pl-8 pr-3 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] font-sans"
              />
            </div>
            <div className="text-xs font-mono text-[var(--text-tertiary)]">
              <span>{filteredCards.length} cards displayed</span>
            </div>
          </div>
        </div>
      )}

      {/* Flashcards Index Card Grid */}
      <div className="mt-5 flex-1">
        {isLoading && flashcards.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-[var(--text-tertiary)] text-xs gap-2 font-mono">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
            <span>RETRIEVING CARD DECK...</span>
          </div>
        ) : flashcards.length === 0 ? (
          <div className="h-80 border border-dashed border-[var(--border-default)] rounded-lg flex flex-col items-center justify-center p-8 text-center bg-[var(--surface)]">
            <div className="w-12 h-12 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-default)] flex items-center justify-center text-[var(--accent)] mb-3 shadow-xs tactile-surface">
              <Layers className="w-6 h-6 stroke-1.5" />
            </div>
            <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif">
              No index cards in this workspace
            </h3>
            <p className="text-xs text-[var(--text-secondary)] max-w-sm mt-1 mb-5 font-sans leading-relaxed">
              Compile spaced recall cards from your documents to cement key definitions, formulas, and hypotheses into long-term memory.
            </p>
            <button
              onClick={() => setIsGenModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
            >
              Synthesize Cards with AI
            </button>
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="text-center py-16 text-xs text-[var(--text-tertiary)] font-serif italic">
            No cards matching "{searchQuery}".
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCards.map((f) => (
              <div
                key={f.id}
                className="p-5 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] hover:border-[var(--border-strong)] transition-all flex flex-col justify-between tactile-surface group shadow-xs"
              >
                <div>
                  <div className="text-[10px] font-mono font-semibold tracking-wider text-[var(--text-tertiary)] mb-2 uppercase flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                      <span>PROMPT / RECALL</span>
                    </span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-[var(--text-tertiary)] font-mono">
                      {f.correctCount > 0 ? 'MASTERED' : 'DRILL'}
                    </span>
                  </div>
                  <div className="text-sm font-serif font-medium text-[var(--text-primary)] leading-snug mb-3.5">
                    {f.front}
                  </div>
                  <div className="text-[10px] font-mono font-semibold tracking-wider text-[var(--text-tertiary)] mb-1.5 pt-3 border-t border-[var(--border-subtle)] uppercase">
                    DEFINITION / SOLUTION
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] leading-relaxed font-sans">
                    {f.back}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] font-mono text-[var(--text-tertiary)]">
                  <span className="tabular-nums">
                    {f.reviewCount} DRILLS · {f.correctCount} MASTERED
                  </span>
                  <button
                    onClick={() => {
                      if (activeWorkspace && confirm('Permanently delete this index card?')) {
                        deleteFlashcard(f.id, activeWorkspace.id)
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-tertiary)] hover:text-[var(--color-danger)] rounded transition-all cursor-pointer"
                    title="Delete card"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Practice Deck Modal — Tactile Heavyweight Index Card */}
      {isPracticeOpen && flashcards.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl flex flex-col p-6 tactile-dialog overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-[var(--text-tertiary)] tabular-nums uppercase tracking-wider">
                  Card {currentIndex + 1} of {flashcards.length}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  {Math.round(((currentIndex + 1) / flashcards.length) * 100)}%
                </span>
              </div>
              <button
                onClick={() => setIsPracticeOpen(false)}
                className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Heavyweight Index Card Plane */}
            <div
              onClick={() => setIsFlipped(!isFlipped)}
              className="h-80 rounded-lg border border-[var(--border-default)] bg-[var(--canvas-subtle)] p-8 flex flex-col items-center justify-center text-center cursor-pointer relative hover:border-[var(--border-strong)] transition-all select-none tactile-surface"
            >
              <div className="text-[10px] font-mono font-semibold tracking-wider text-[var(--text-tertiary)] mb-4 uppercase">
                {isFlipped ? 'REVERSE [SPACE TO FLIP]' : 'OBVERSE [SPACE TO REVEAL]'}
              </div>
              <div className="text-base font-serif font-medium text-[var(--text-primary)] max-w-md leading-relaxed">
                {isFlipped
                  ? flashcards[currentIndex].back
                  : flashcards[currentIndex].front}
              </div>
              <div className="absolute bottom-4 text-[11px] font-mono text-[var(--text-tertiary)] flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5" />
                <span>Tap or Press Space to Flip</span>
              </div>
            </div>

            {/* Tactile Response Keys */}
            <div className="flex items-center justify-center gap-3 mt-5">
              <button
                onClick={() => handleReviewAnswer(false)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[var(--color-danger)]/10 hover:bg-[var(--color-danger)]/20 border border-[var(--color-danger)]/30 text-xs font-mono font-medium text-[var(--color-danger)] rounded-md transition-all tactile-btn cursor-pointer"
                title="Shortcut: 1"
              >
                <XIcon className="w-3.5 h-3.5" />
                <span>[1] Needs Practice</span>
              </button>
              <button
                onClick={() => handleReviewAnswer(true)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[var(--color-success)]/10 hover:bg-[var(--color-success)]/20 border border-[var(--color-success)]/30 text-xs font-mono font-medium text-[var(--color-success)] rounded-md transition-all tactile-btn cursor-pointer"
                title="Shortcut: 2"
              >
                <Check className="w-3.5 h-3.5" />
                <span>[2] Mastered</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Generator Modal */}
      {isGenModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-6 tactile-dialog">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] mb-4">
              <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif">
                Synthesize Review Cards
              </h3>
              <button
                onClick={() => setIsGenModalOpen(false)}
                className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateSubmit} className="space-y-4 font-sans">
              <div>
                <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">
                  Concept Scope
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Asymmetric Cryptography, Cell Organelles, Torts"
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">
                  Target Batch Size
                </label>
                <select
                  value={count}
                  onChange={(e) => setCount(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] font-sans"
                >
                  <option value={4}>4 Cards</option>
                  <option value={6}>6 Cards</option>
                  <option value={10}>10 Cards</option>
                  <option value={15}>15 Cards</option>
                </select>
              </div>

              {sources.length > 0 && (
                <div>
                  <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">
                    Grounded Reference Sources ({sources.length})
                  </label>
                  <div className="max-h-32 overflow-y-auto space-y-1.5 p-2 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-lg">
                    {sources.map((s) => {
                      const isChecked = selectedSources.includes(s.id)
                      return (
                        <label
                          key={s.id}
                          className="flex items-center gap-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              setSelectedSources((prev) =>
                                isChecked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                              )
                            }}
                            className="rounded border-[var(--border-default)] text-[var(--accent)] focus:ring-0"
                          />
                          <span className="truncate">{s.name}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setIsGenModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
                >
                  {isGenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Synthesize
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Add Card Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-6 tactile-dialog">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] mb-4">
              <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif">
                Add Manual Recall Card
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleManualAdd} className="space-y-4 font-sans">
              <div>
                <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">
                  Front (Prompt / Query)
                </label>
                <textarea
                  value={manualFront}
                  onChange={(e) => setManualFront(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none font-serif"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">
                  Back (Definition / Solution / Mechanism)
                </label>
                <textarea
                  value={manualBack}
                  onChange={(e) => setManualBack(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none font-sans"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
                >
                  Save Card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
