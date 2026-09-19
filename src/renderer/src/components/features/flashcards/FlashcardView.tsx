import React, { useEffect, useState } from 'react'
import {
  Layers,
  Plus,
  Play,
  Trash2,
  RotateCw,
  Check,
  X as XIcon,
  Sparkles,
  Loader2,
  X
} from 'lucide-react'
import { useWorkspaceStore } from '../../../stores/workspaceStore'
import { useFlashcardStore } from '../../../stores/flashcardStore'
import { useSourceStore } from '../../../stores/sourceStore'

export const FlashcardView: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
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

  // Practice session state
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)

  useEffect(() => {
    if (activeWorkspace) {
      loadFlashcards(activeWorkspace.id)
    }
  }, [activeWorkspace])

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace || isGenerating) return
    try {
      await generateFlashcards({
        workspaceId: activeWorkspace.id,
        topic: topic.trim() || 'Core Concepts',
        count,
        sourceIds: selectedSources.length > 0 ? selectedSources : undefined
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

  return (
    <div className="h-full flex flex-col p-6 overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-400" />
            Spaced Repetition Flashcards
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Build active recall flashcard decks from your study sources to memorize key terms and definitions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {flashcards.length > 0 && (
            <button
              onClick={() => {
                setCurrentIndex(0)
                setIsFlipped(false)
                setIsPracticeOpen(true)
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shadow transition-colors"
            >
              <Play className="w-4 h-4" />
              Practice Deck ({flashcards.length})
            </button>
          )}

          <button
            onClick={() => setIsGenModalOpen(true)}
            disabled={!activeWorkspace || isGenerating}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white shadow transition-colors"
          >
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Generate Cards
          </button>

          <button
            onClick={() => setIsAddModalOpen(true)}
            disabled={!activeWorkspace}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Manual Card
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Flashcards Grid */}
      <div className="mt-6 flex-1">
        {isLoading && flashcards.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-slate-500 text-sm gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
            Loading flashcards...
          </div>
        ) : flashcards.length === 0 ? (
          <div className="h-72 border-2 border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center p-8 text-center bg-slate-900/20">
            <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mb-3 text-slate-400">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-200">No flashcards yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
              Click &quot;Generate Cards&quot; to synthesize review cards from your documents, or create them manually.
            </p>
            <button
              onClick={() => setIsGenModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow transition-colors"
            >
              Generate Cards with AI
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {flashcards.map((f) => (
              <div
                key={f.id}
                className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-blue-400 mb-1">FRONT</div>
                  <div className="text-sm font-medium text-slate-100 leading-snug mb-3">
                    {f.front}
                  </div>
                  <div className="text-xs font-bold text-emerald-400 mb-1 pt-2 border-t border-slate-800/80">
                    BACK
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed">
                    {f.back}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    Reviews: {f.reviewCount} ({f.correctCount} correct)
                  </span>
                  <button
                    onClick={() => {
                      if (activeWorkspace && confirm('Delete this card?')) {
                        deleteFlashcard(f.id, activeWorkspace.id)
                      }
                    }}
                    className="p-1 text-slate-500 hover:text-red-400 rounded transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Practice Deck Modal */}
      {isPracticeOpen && flashcards.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <span className="text-xs font-mono font-medium text-slate-400">
                Card {currentIndex + 1} of {flashcards.length}
              </span>
              <button
                onClick={() => setIsPracticeOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Flip Card */}
            <div
              onClick={() => setIsFlipped(!isFlipped)}
              className="h-64 rounded-2xl border border-slate-700 bg-slate-950 p-6 flex flex-col items-center justify-center text-center cursor-pointer shadow-inner relative hover:border-slate-600 transition-all select-none"
            >
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
                {isFlipped ? 'Answer (Click to flip)' : 'Prompt (Click to reveal answer)'}
              </div>
              <div className="text-base font-semibold text-slate-100 max-w-sm">
                {isFlipped
                  ? flashcards[currentIndex].back
                  : flashcards[currentIndex].front}
              </div>
              <div className="absolute bottom-3 text-xs text-slate-500 flex items-center gap-1">
                <RotateCw className="w-3 h-3" /> Flip card
              </div>
            </div>

            {/* Answer Buttons */}
            <div className="flex items-center justify-center gap-4 mt-6">
              <button
                onClick={() => handleReviewAnswer(false)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-red-950/60 hover:bg-red-900/60 border border-red-800 text-xs font-bold text-red-300 rounded-xl transition-colors"
              >
                <XIcon className="w-4 h-4" /> Need Practice
              </button>
              <button
                onClick={() => handleReviewAnswer(true)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800 text-xs font-bold text-emerald-300 rounded-xl transition-colors"
              >
                <Check className="w-4 h-4" /> Got It Right
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Generator Modal */}
      {isGenModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <h3 className="text-base font-semibold text-slate-100">
                Generate Flashcards with AI
              </h3>
              <button
                onClick={() => setIsGenModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Topic / Concept
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Mitochondria, Graph Algorithms, Constitutional Law"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Number of Cards
                </label>
                <select
                  value={count}
                  onChange={(e) => setCount(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100"
                >
                  <option value={4}>4 Cards</option>
                  <option value={6}>6 Cards</option>
                  <option value={10}>10 Cards</option>
                  <option value={15}>15 Cards</option>
                </select>
              </div>

              {sources.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Ground Cards in Sources (Optional)
                  </label>
                  <div className="max-h-28 overflow-y-auto space-y-1 p-2 bg-slate-950 border border-slate-800 rounded-lg">
                    {sources.map((s) => {
                      const isChecked = selectedSources.includes(s.id)
                      return (
                        <label
                          key={s.id}
                          className="flex items-center gap-2 text-xs text-slate-300 hover:text-slate-100 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              setSelectedSources((prev) =>
                                isChecked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                              )
                            }}
                          />
                          <span className="truncate">{s.name}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsGenModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white shadow"
                >
                  {isGenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Generate Cards
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Add Card Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <h3 className="text-base font-semibold text-slate-100">Add Manual Card</h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleManualAdd} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Front (Prompt / Question)
                </label>
                <textarea
                  value={manualFront}
                  onChange={(e) => setManualFront(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Back (Answer / Definition)
                </label>
                <textarea
                  value={manualBack}
                  onChange={(e) => setManualBack(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow"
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
