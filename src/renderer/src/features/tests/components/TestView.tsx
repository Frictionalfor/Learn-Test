import React, { useEffect, useState, useRef } from 'react'
import {
  Plus,
  Play,
  Trash2,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  X,
  Award,
  Search,
  Check,
  AlertTriangle,
  ChevronRight,
  ChevronLeft
} from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useTestStore } from '../store/testStore'
import { useSourceStore } from '../../sources/store/sourceStore'
import { useModelStore } from '../../../core/modelStore'

export const TestView: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const { activeModelId } = useModelStore()
  const {
    tests,
    activeTest,
    lastResult,
    isLoading,
    isGenerating,
    error,
    generationWarning,
    loadTests,
    loadTestDetails,
    submitTest,
    deleteTest,
    generateTest,
    clearActiveTest,
    clearLastResult,
    clearGenerationWarning
  } = useTestStore()

  const { sources } = useSourceStore()

  // Generate modal state
  const [isGenModalOpen, setIsGenModalOpen] = useState(false)
  const [topic, setTopic] = useState('')
  const [questionCount, setQuestionCount] = useState(5)
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [selectedSources, setSelectedSources] = useState<string[]>([])

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all')

  // Proctor / Active Test State
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({})
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null)
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const handleSubmitExamRef = useRef<() => Promise<void>>(() => Promise.resolve())

  useEffect(() => {
    if (activeWorkspace) {
      loadTests(activeWorkspace.id)
    }
  }, [activeWorkspace])

  // Countdown timer for proctored examination
  useEffect(() => {
    if (activeTest && activeTest.test.timeLimitSeconds) {
      setTimeRemaining(activeTest.test.timeLimitSeconds)
      timerRef.current = setInterval(() => {
        setTimeRemaining((prev) => {
          if (prev === null || prev <= 1) {
            clearInterval(timerRef.current!)
            handleSubmitExamRef.current()
            return 0
          }
          return prev - 1
        })
      }, 1000)
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [activeTest])

  // Keyboard navigation during examination: '1'-'4' or 'a'-'d' to choose option, arrows to navigate
  useEffect(() => {
    if (!activeTest) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't capture when typing in text inputs
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return

      const currentQ = activeTest.questions[activeQuestionIndex]
      if (!currentQ) return

      const key = e.key.toLowerCase()

      // Option selection via 1-4 or a-d
      let selectedOptionIndex = -1
      if (['1', '2', '3', '4'].includes(key)) {
        selectedOptionIndex = parseInt(key, 10) - 1
      } else if (['a', 'b', 'c', 'd'].includes(key)) {
        selectedOptionIndex = key.charCodeAt(0) - 97
      }

      if (
        selectedOptionIndex >= 0 &&
        selectedOptionIndex < currentQ.options.length
      ) {
        e.preventDefault()
        setUserAnswers((prev) => ({
          ...prev,
          [currentQ.id]: currentQ.options[selectedOptionIndex]
        }))
      } else if (e.key === 'ArrowRight' || e.key === 'j') {
        if (activeQuestionIndex < activeTest.questions.length - 1) {
          setActiveQuestionIndex((prev) => prev + 1)
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'k') {
        if (activeQuestionIndex > 0) {
          setActiveQuestionIndex((prev) => prev - 1)
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeTest, activeQuestionIndex])

  const handleStartExam = async (testId: string) => {
    setUserAnswers({})
    setActiveQuestionIndex(0)
    await loadTestDetails(testId)
  }

  const handleSubmitExam = async () => {
    if (!activeTest) return
    if (timerRef.current) clearInterval(timerRef.current)

    const formattedAnswers = Object.entries(userAnswers).map(
      ([questionId, answer]) => ({
        questionId,
        userAnswer: answer
      })
    )

    await submitTest({
      testId: activeTest.test.id,
      answers: formattedAnswers
    })
  }
  handleSubmitExamRef.current = handleSubmitExam

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace || isGenerating) return
    try {
      await generateTest({
        workspaceId: activeWorkspace.id,
        topic: topic.trim() || 'General Knowledge',
        questionCount,
        difficulty,
        sourceIds: selectedSources.length > 0 ? selectedSources : undefined,
        modelId: activeModelId || undefined
      })
      setIsGenModalOpen(false)
      setTopic('')
    } catch {}
  }

  // Filtered tests
  const filteredTests = tests.filter((t) => {
    const matchesQuery = t.title.toLowerCase().includes(searchQuery.toLowerCase())
    const diff = (t.difficulty || '').toLowerCase()
    const matchesDiff = difficultyFilter === 'all' || diff === difficultyFilter.toLowerCase()
    return matchesQuery && matchesDiff
  })

  return (
    <div className="h-full flex flex-col p-6 md:p-8 overflow-y-auto select-none bg-[var(--canvas)]">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-md bg-[var(--surface-raised)] text-[var(--text-tertiary)] border border-[var(--border-subtle)]">
              EVALUATION DESK
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] font-serif">
            Proctored Assessments &amp; Examinations
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-sans max-w-xl">
            Rigorous evaluations synthesized from your primary materials with immediate scoring, timing, and error audits.
          </p>
        </div>

        <button
          onClick={() => setIsGenModalOpen(true)}
          disabled={!activeWorkspace || isGenerating}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
        >
          {isGenerating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Plus className="w-3.5 h-3.5" />
          )}
          <span>New Assessment</span>
        </button>
      </div>

      {generationWarning && (
        <div className="mt-4 p-3.5 bg-amber-950/20 border border-[var(--color-warning)] rounded-md text-xs font-mono text-[var(--color-warning)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{generationWarning}</span>
          </div>
          <button
            onClick={clearGenerationWarning}
            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--color-warning)] transition-colors"
            title="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="mt-4 p-3.5 bg-red-950/20 border border-[var(--color-danger)] rounded-md text-xs font-mono text-[var(--color-danger)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => setIsGenModalOpen(true)}
            className="px-2.5 py-1 rounded bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] uppercase tracking-wider text-[10px] transition-colors"
          >
            Retry Settings
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      {tests.length > 0 && (
        <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--text-tertiary)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search assessments..."
                className="w-full pl-8 pr-3 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] font-sans"
              />
            </div>

            {/* Difficulty Filter */}
            <div className="flex items-center bg-[var(--surface)] p-0.5 rounded-lg border border-[var(--border-default)] text-[10px] font-mono">
              {['all', 'easy', 'medium', 'hard'].map((d) => (
                <button
                  key={d}
                  onClick={() => setDifficultyFilter(d)}
                  className={`px-2 py-1 rounded capitalize transition-all cursor-pointer ${
                    difficultyFilter === d
                      ? 'bg-[var(--surface-raised)] text-[var(--text-primary)] font-semibold shadow-xs'
                      : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                  }`}
                >
                  {d === 'all' ? 'All' : d === 'easy' ? 'Elementary' : d === 'medium' ? 'Interm.' : 'Advanced'}
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs font-mono text-[var(--text-tertiary)] flex items-center gap-2">
            <span>{filteredTests.length} assessments</span>
          </div>
        </div>
      )}

      {/* Tests Catalog */}
      <div className="mt-5 flex-1">
        {isLoading && tests.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-[var(--text-tertiary)] text-xs gap-2 font-mono">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
            <span>RETRIEVING ASSESSMENTS...</span>
          </div>
        ) : tests.length === 0 ? (
          <div className="h-80 border border-dashed border-[var(--border-default)] rounded-lg flex flex-col items-center justify-center p-8 text-center bg-[var(--surface)]">
            <div className="w-12 h-12 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-default)] flex items-center justify-center text-[var(--accent)] mb-3 shadow-xs tactile-surface">
              <Award className="w-6 h-6 stroke-1.5" />
            </div>
            <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif">
              No assessments compiled yet
            </h3>
            <p className="text-xs text-[var(--text-secondary)] max-w-sm mt-1 mb-5 font-sans leading-relaxed">
              Compile your first proctored examination from your course library to rigorously evaluate conceptual retention and mechanics.
            </p>
            <button
              onClick={() => setIsGenModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
            >
              Compile First Assessment
            </button>
          </div>
        ) : filteredTests.length === 0 ? (
          <div className="text-center py-16 text-xs text-[var(--text-tertiary)] font-serif italic">
            No assessments found matching filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTests.map((test) => {
              const isCompleted = test.completedAt !== null && test.completedAt !== undefined
              return (
                <div
                  key={test.id}
                  className="p-5 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] hover:border-[var(--border-strong)] transition-all flex flex-col justify-between tactile-surface group shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] font-serif truncate">
                        {test.title}
                      </h3>
                      <span className="text-[10px] uppercase font-mono font-medium px-2 py-0.5 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-[var(--text-secondary)] shrink-0">
                        {test.difficulty}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-tertiary)] mt-2">
                      <span className="tabular-nums">{test.questionCount} Items</span>
                      {test.timeLimitSeconds && (
                        <span className="flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3 opacity-60" />
                          {Math.round(test.timeLimitSeconds / 60)} min
                        </span>
                      )}
                    </div>

                    {isCompleted ? (
                      <div className="mt-3 p-3 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-md flex items-center justify-between font-mono text-xs">
                        <span className="text-[var(--text-tertiary)] uppercase text-[10px]">RECORDED SCORE</span>
                        <span className="font-semibold text-[var(--color-success)] tabular-nums">
                          {test.score} / {test.questionCount} ({test.percentage}%)
                        </span>
                      </div>
                    ) : (
                      <div className="mt-3 p-3 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-md text-[11px] font-mono text-[var(--text-tertiary)] flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                        <span>READY FOR PROCTORED EXAMINATION</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
                    <button
                      onClick={() => handleStartExam(test.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
                    >
                      <Play className="w-3 h-3 text-[var(--accent)]" />
                      <span>{isCompleted ? 'Retake' : 'Start Exam'}</span>
                    </button>

                    <button
                      onClick={() => {
                        if (activeWorkspace && confirm(`Permanently delete assessment "${test.title}"?`)) {
                          deleteTest(test.id, activeWorkspace.id)
                        }
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-tertiary)] hover:text-[var(--color-danger)] rounded transition-all cursor-pointer"
                      title="Delete test"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Synthesis Modal */}
      {isGenModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-6 tactile-dialog">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] mb-4">
              <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif">
                Compile New Assessment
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
                  Examination Subject
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Memory Management, Organic Reactions, Constitutional Law"
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">
                    Item Count
                  </label>
                  <select
                    value={questionCount}
                    onChange={(e) => setQuestionCount(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] font-sans"
                  >
                    <option value={3}>3 Questions</option>
                    <option value={5}>5 Questions</option>
                    <option value={10}>10 Questions</option>
                    <option value={15}>15 Questions</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">
                    Difficulty Stratum
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')
                    }
                    className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] font-sans"
                  >
                    <option value="easy">Elementary</option>
                    <option value="medium">Intermediate</option>
                    <option value="hard">Advanced</option>
                  </select>
                </div>
              </div>

              {sources.length > 0 && (
                <div>
                  <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1.5">
                    Ground in Specific Sources ({sources.length})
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
                  Compile Exam
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Proctor Mode: Interactive Examination Canvas */}
      {activeTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4">
          <div className="w-full max-w-3xl bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl flex flex-col max-h-[92vh] tactile-dialog overflow-hidden">
            {/* Exam Header & Progress bar */}
            <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-raised)] shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif">
                    {activeTest.test.title}
                  </h3>
                  <span className="text-[11px] font-mono text-[var(--text-tertiary)] uppercase tracking-wider">
                    TIER: {activeTest.test.difficulty} · {activeTest.questions.length} QUESTIONS
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {timeRemaining !== null && (
                    <div className="flex items-center gap-1.5 px-3 py-1 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs font-mono font-semibold text-[var(--color-warning)] tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      {Math.floor(timeRemaining / 60)}:
                      {(timeRemaining % 60).toString().padStart(2, '0')}
                    </div>
                  )}
                  <button
                    onClick={clearActiveTest}
                    className="p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                    title="Exit proctor"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Shortened assessment warning */}
              {generationWarning && (
                <div className="mt-3 p-2.5 bg-amber-950/20 border border-[var(--color-warning)]/60 rounded-md text-[11px] font-mono text-[var(--color-warning)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{generationWarning}</span>
                  </div>
                  <button
                    onClick={clearGenerationWarning}
                    className="p-0.5 rounded hover:bg-[var(--surface-hover)] text-[var(--color-warning)]"
                    title="Dismiss notice"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {/* Question Navigation Pill Strip */}
              <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-[var(--border-subtle)] overflow-x-auto pb-0.5">
                {activeTest.questions.map((q, qIdx) => {
                  const isAnswered = !!userAnswers[q.id]
                  const isCurrent = activeQuestionIndex === qIdx
                  return (
                    <button
                      key={q.id}
                      onClick={() => setActiveQuestionIndex(qIdx)}
                      className={`h-7 px-2.5 rounded-md font-mono text-[11px] transition-all flex items-center gap-1 cursor-pointer shrink-0 border ${
                        isCurrent
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-bold'
                          : isAnswered
                          ? 'bg-[var(--surface)] text-[var(--color-success)] border-[var(--color-success)]/40 font-medium'
                          : 'bg-[var(--canvas-subtle)] text-[var(--text-tertiary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <span>Q{qIdx + 1}</span>
                      {isAnswered && <Check className="w-2.5 h-2.5" />}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Active Question View */}
            {activeTest.questions[activeQuestionIndex] && (
              <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-mono text-[var(--text-tertiary)]">
                    <span>
                      QUESTION {activeQuestionIndex + 1} OF {activeTest.questions.length}
                    </span>
                    <span className="text-[10px] opacity-75">SHORTCUTS: KEYS [1-4] OR [A-D]</span>
                  </div>

                  <p className="font-serif text-lg font-medium text-[var(--text-primary)] leading-relaxed">
                    {activeTest.questions[activeQuestionIndex].question}
                  </p>
                </div>

                {/* Options Grid */}
                <div className="space-y-2.5 pt-2">
                  {activeTest.questions[activeQuestionIndex].options.map((opt, optIdx) => {
                    const currentQ = activeTest.questions[activeQuestionIndex]
                    const isSelected = userAnswers[currentQ.id] === opt
                    const letter = String.fromCharCode(65 + optIdx)

                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() =>
                          setUserAnswers((prev) => ({ ...prev, [currentQ.id]: opt }))
                        }
                        className={`w-full p-4 rounded-md border text-left text-xs transition-all tactile-btn cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-[var(--surface)] border-[var(--accent)] text-[var(--text-primary)] shadow-sm font-medium ring-1 ring-[var(--accent)]/30'
                            : 'bg-[var(--canvas-subtle)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center font-mono font-bold text-[11px] border ${
                              isSelected
                                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                                : 'bg-[var(--surface)] text-[var(--text-tertiary)] border-[var(--border-subtle)]'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="font-sans text-[13px] leading-relaxed">{opt}</span>
                        </div>

                        {isSelected && (
                          <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Exam Footer Navigation */}
            <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex items-center justify-between bg-[var(--surface-raised)] font-mono text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={activeQuestionIndex === 0}
                  onClick={() => setActiveQuestionIndex((prev) => Math.max(0, prev - 1))}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={activeQuestionIndex === activeTest.questions.length - 1}
                  onClick={() =>
                    setActiveQuestionIndex((prev) =>
                      Math.min(activeTest.questions.length - 1, prev + 1)
                    )
                  }
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 transition-all cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-4">
                <span className="hidden sm:inline text-[var(--text-tertiary)] tabular-nums uppercase text-[11px]">
                  {Object.keys(userAnswers).length} / {activeTest.questions.length} answered
                </span>

                <button
                  onClick={handleSubmitExam}
                  className="px-5 py-2 rounded-lg bg-[var(--color-success)] hover:opacity-90 text-xs font-mono uppercase tracking-wider font-semibold text-white transition-all tactile-btn cursor-pointer shadow-xs"
                >
                  Submit Examination
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Examination Score Transcript */}
      {lastResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl flex flex-col max-h-[88vh] tactile-dialog overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-raised)]">
              <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif flex items-center gap-2">
                <Award className="w-4 h-4 text-[var(--color-warning)]" />
                Examination Transcript &amp; Review
              </h3>
              <button onClick={clearLastResult} className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              {/* Official Academic Grade Box */}
              <div className="p-5 rounded-lg bg-[var(--canvas-subtle)] border border-[var(--border-default)] flex items-center justify-between tactile-surface">
                <div>
                  <div className="text-2xl font-bold font-mono text-[var(--text-primary)] tabular-nums">
                    {lastResult.score} / {lastResult.totalCount} Correct
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1 font-sans">{lastResult.summary}</div>
                </div>
                <div
                  className={`text-lg font-mono font-bold px-4 py-2 rounded-md border ${
                    lastResult.passed
                      ? 'bg-[var(--color-success)]/10 text-[var(--color-success)] border-[var(--color-success)]/30'
                      : 'bg-[var(--color-danger)]/10 text-[var(--color-danger)] border-[var(--color-danger)]/30'
                  }`}
                >
                  {lastResult.percentage}%
                </div>
              </div>

              {/* Detailed answers */}
              <div className="space-y-3 pt-2">
                <h4 className="text-[10px] font-mono font-semibold text-[var(--text-tertiary)] uppercase tracking-widest">
                  ITEMIZED QUESTION REVIEW
                </h4>
                {lastResult.questions.map((q, idx) => {
                  const ans = lastResult.answers.find((a) => a.questionId === q.id)
                  const isCorrect = ans?.isCorrect
                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-md border text-xs space-y-2 tactile-surface ${
                        isCorrect
                          ? 'bg-[var(--color-success)]/5 border-[var(--color-success)]/20'
                          : 'bg-[var(--color-danger)]/5 border-[var(--color-danger)]/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-serif font-medium text-[var(--text-primary)] text-[14px]">
                          {idx + 1}. {q.question}
                        </span>
                        {isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[var(--color-danger)] shrink-0" />
                        )}
                      </div>

                      <div className="text-[var(--text-secondary)] space-y-1 font-mono text-[11px]">
                        <div>
                          <span className="text-[var(--text-tertiary)] uppercase">Submission:</span>{' '}
                          {ans?.userAnswer || '(None)'}
                        </div>
                        {!isCorrect && (
                          <div className="text-[var(--color-success)] font-medium">
                            <span className="uppercase">Correct solution:</span> {q.correctAnswer}
                          </div>
                        )}
                        {q.explanation && (
                          <div className="mt-2 pt-2 text-[var(--text-secondary)] border-t border-[var(--border-subtle)] font-sans text-xs leading-relaxed">
                            <span className="font-mono text-[10px] uppercase text-[var(--text-tertiary)] block mb-0.5">Rationale:</span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="p-4 border-t border-[var(--border-subtle)] flex items-center justify-between bg-[var(--surface-raised)]">
              <span className="text-xs font-mono text-[var(--text-tertiary)]">
                RESULT ARCHIVED TO LEDGER
              </span>
              <button
                onClick={clearLastResult}
                className="px-4 py-1.5 bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] rounded-lg text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
              >
                Close Transcript
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
