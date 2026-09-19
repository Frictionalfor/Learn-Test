import React, { useEffect, useState } from 'react'
import {
  CheckSquare,
  Plus,
  Play,
  Clock,
  Award,
  AlertCircle,
  Loader2,
  Trash2,
  CheckCircle2,
  XCircle,
  X
} from 'lucide-react'
import { useWorkspaceStore } from '../../../stores/workspaceStore'
import { useTestStore } from '../../../stores/testStore'
import { useSourceStore } from '../../../stores/sourceStore'
import type { Question } from '@shared/types/test'

export const TestView: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const {
    tests,
    activeTest,
    lastResult,
    isLoading,
    isGenerating,
    error,
    loadTests,
    loadTestDetails,
    generateTest,
    submitTest,
    deleteTest,
    clearActiveTest,
    clearLastResult
  } = useTestStore()

  const { sources } = useSourceStore()

  // Generation Modal State
  const [isGenModalOpen, setIsGenModalOpen] = useState(false)
  const [topic, setTopic] = useState('')
  const [questionCount, setQuestionCount] = useState(5)
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [selectedSources, setSelectedSources] = useState<string[]>([])

  // Exam Taking State
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({})
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null)

  useEffect(() => {
    if (activeWorkspace) {
      loadTests(activeWorkspace.id)
    }
  }, [activeWorkspace])

  // Timer countdown during exam
  useEffect(() => {
    if (timeRemaining === null || timeRemaining <= 0) return
    const timer = setInterval(() => {
      setTimeRemaining((prev) => (prev !== null && prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [timeRemaining])

  const handleStartExam = async (testId: string) => {
    await loadTestDetails(testId)
    setUserAnswers({})
    clearLastResult()
    const found = tests.find((t) => t.id === testId)
    setTimeRemaining(found?.timeLimitSeconds || 300)
  }

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace || isGenerating) return

    try {
      await generateTest({
        workspaceId: activeWorkspace.id,
        topic: topic.trim() || 'Core Topics',
        questionCount,
        difficulty,
        sourceIds: selectedSources.length > 0 ? selectedSources : undefined
      })
      setIsGenModalOpen(false)
      setTopic('')
    } catch {}
  }

  const handleSubmitExam = async () => {
    if (!activeTest) return
    const formatted = Object.entries(userAnswers).map(([questionId, userAnswer]) => ({
      questionId,
      userAnswer
    }))
    await submitTest({
      testId: activeTest.test.id,
      answers: formatted
    })
    clearActiveTest()
    setTimeRemaining(null)
  }

  return (
    <div className="h-full flex flex-col p-6 overflow-y-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-blue-400" />
            Assessments & Examination Mode
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Generate multiple-choice tests grounded in your workspace materials and evaluate mastery.
          </p>
        </div>

        <button
          onClick={() => setIsGenModalOpen(true)}
          disabled={!activeWorkspace || isGenerating}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white shadow transition-colors"
        >
          {isGenerating ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Plus className="w-4 h-4" />
          )}
          Generate Assessment
        </button>
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Test List */}
      <div className="mt-6 flex-1">
        {isLoading && tests.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-slate-500 text-sm gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" /> Loading tests...
          </div>
        ) : tests.length === 0 ? (
          <div className="h-72 border-2 border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center p-8 text-center bg-slate-900/20">
            <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mb-3 text-slate-400">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-200">No tests created yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
              Click &quot;Generate Assessment&quot; to formulate a custom quiz based on your course sources.
            </p>
            <button
              onClick={() => setIsGenModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow transition-colors"
            >
              Generate First Test
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tests.map((test) => {
              const isCompleted = test.completedAt !== null && test.completedAt !== undefined
              return (
                <div
                  key={test.id}
                  className="p-5 rounded-xl border border-slate-800 bg-slate-900/40 hover:border-slate-700 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-sm font-semibold text-slate-100 truncate">
                        {test.title}
                      </h3>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                        {test.difficulty}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-2">
                      <span>{test.questionCount} Questions</span>
                      {test.timeLimitSeconds && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-500" />
                          {Math.round(test.timeLimitSeconds / 60)} min
                        </span>
                      )}
                    </div>

                    {isCompleted ? (
                      <div className="mt-4 p-2.5 bg-slate-950/60 border border-slate-800 rounded-lg flex items-center justify-between">
                        <span className="text-xs text-slate-400">Score:</span>
                        <span className="text-sm font-bold text-emerald-400">
                          {test.score}/{test.questionCount} ({test.percentage}%)
                        </span>
                      </div>
                    ) : (
                      <div className="mt-4 p-2.5 bg-slate-950/30 border border-slate-800/60 rounded-lg text-xs text-slate-500">
                        Ready to start
                      </div>
                    )}
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                    <button
                      onClick={() => handleStartExam(test.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-medium text-white transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {isCompleted ? 'Retake Exam' : 'Start Exam'}
                    </button>

                    <button
                      onClick={() => {
                        if (activeWorkspace && confirm('Delete this test?')) {
                          deleteTest(test.id, activeWorkspace.id)
                        }
                      }}
                      className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-800 rounded transition-colors"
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

      {/* Generate Assessment Modal */}
      {isGenModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <h3 className="text-base font-semibold text-slate-100">
                Generate Custom Assessment
              </h3>
              <button
                onClick={() => setIsGenModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleGenerateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Topic / Exam Focus
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Chapter 3: Cellular Respiration, Operating Systems Deadlocks"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Question Count
                  </label>
                  <select
                    value={questionCount}
                    onChange={(e) => setQuestionCount(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100"
                  >
                    <option value={3}>3 Questions</option>
                    <option value={5}>5 Questions</option>
                    <option value={10}>10 Questions</option>
                    <option value={15}>15 Questions</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Difficulty Level
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')
                    }
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100"
                  >
                    <option value="easy">Easy (Definitions & Facts)</option>
                    <option value="medium">Medium (Application)</option>
                    <option value="hard">Hard (Analysis & Deep Concepts)</option>
                  </select>
                </div>
              </div>

              {sources.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Ground Questions in Specific Sources (Optional)
                  </label>
                  <div className="max-h-32 overflow-y-auto space-y-1 p-2 bg-slate-950 border border-slate-800 rounded-lg">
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
                  className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white shadow"
                >
                  {isGenerating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Generate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Interactive Exam Mode Modal */}
      {activeTest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
            {/* Exam Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  {activeTest.test.title}
                </h3>
                <span className="text-xs text-slate-400">
                  {activeTest.questions.length} Questions • {activeTest.test.difficulty}
                </span>
              </div>

              <div className="flex items-center gap-4">
                {timeRemaining !== null && (
                  <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-800 border border-slate-700 rounded-lg text-xs font-mono font-bold text-amber-400">
                    <Clock className="w-3.5 h-3.5" />
                    {Math.floor(timeRemaining / 60)}:
                    {(timeRemaining % 60).toString().padStart(2, '0')}
                  </div>
                )}
                <button
                  onClick={clearActiveTest}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Questions Form */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {activeTest.questions.map((q: Question, idx: number) => (
                <div key={q.id} className="p-5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-3">
                  <div className="flex items-start gap-2">
                    <span className="font-bold text-blue-400 text-sm shrink-0">
                      Q{idx + 1}.
                    </span>
                    <p className="text-sm font-medium text-slate-200">{q.question}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = userAnswers[q.id] === opt
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() =>
                            setUserAnswers((prev) => ({ ...prev, [q.id]: opt }))
                          }
                          className={`p-3 rounded-lg border text-left text-xs font-medium transition-all ${
                            isSelected
                              ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <span className="text-slate-500 mr-2 font-mono">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Exam Footer */}
            <div className="px-6 py-4 border-t border-slate-800 flex items-center justify-between bg-slate-950/50">
              <span className="text-xs text-slate-400">
                Answered {Object.keys(userAnswers).length} of {activeTest.questions.length}
              </span>
              <button
                onClick={handleSubmitExam}
                className="px-6 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow transition-colors"
              >
                Submit Exam
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Test Results Modal */}
      {lastResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
              <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                Examination Results
              </h3>
              <button onClick={clearLastResult} className="p-1 text-slate-400 hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-2xl font-black text-slate-100">
                    {lastResult.score} / {lastResult.totalCount}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{lastResult.summary}</div>
                </div>
                <div
                  className={`text-xl font-bold px-4 py-2 rounded-xl ${
                    lastResult.passed
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-red-950 text-red-400 border border-red-800'
                  }`}
                >
                  {lastResult.percentage}%
                </div>
              </div>

              {/* Detailed answers */}
              <div className="space-y-3 pt-2">
                <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Review Explanations
                </h4>
                {lastResult.questions.map((q, idx) => {
                  const ans = lastResult.answers.find((a) => a.questionId === q.id)
                  const isCorrect = ans?.isCorrect
                  return (
                    <div
                      key={q.id}
                      className={`p-4 rounded-xl border text-xs space-y-2 ${
                        isCorrect
                          ? 'bg-emerald-950/15 border-emerald-800/40'
                          : 'bg-red-950/15 border-red-800/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-slate-200">
                          {idx + 1}. {q.question}
                        </span>
                        {isCorrect ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                        )}
                      </div>

                      <div className="text-slate-400 space-y-1">
                        <div>
                          <span className="font-medium text-slate-300">Your answer:</span>{' '}
                          {ans?.userAnswer || '(None)'}
                        </div>
                        {!isCorrect && (
                          <div className="text-emerald-400 font-medium">
                            Correct answer: {q.correctAnswer}
                          </div>
                        )}
                        {q.explanation && (
                          <div className="mt-1 pt-1 text-slate-400 border-t border-slate-800/60 italic">
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="p-4 border-t border-slate-800 flex justify-end">
              <button
                onClick={clearLastResult}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-semibold text-white"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
