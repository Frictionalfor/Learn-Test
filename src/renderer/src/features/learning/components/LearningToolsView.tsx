import React, { useState } from 'react'
import {
  BookOpen,
  HelpCircle,
  Copy,
  Check,
  BookmarkPlus,
  Loader2,
  FileText,
  AlignLeft,
  GraduationCap,
  Sparkles,
  Compass,
  AlertCircle,
  RefreshCw,
  Clock
} from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useSourceStore } from '../../sources/store/sourceStore'
import { useLearningStore } from '../store/learningStore'
import { useModelStore } from '../../../core/modelStore'
import type { SummaryType, ExplainMode } from '@shared/types/learning'

export const LearningToolsView: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const { sources } = useSourceStore()
  const { activeModelId } = useModelStore()
  const { result, isLoading, error, generateSummary, explainConcept, clearResult } =
    useLearningStore()

  const [toolTab, setToolTab] = useState<'summary' | 'explain'>('summary')

  // Summary Form State
  const [summaryType, setSummaryType] = useState<SummaryType>('detailed')
  const [selectedSourceId, setSelectedSourceId] = useState<string>('')
  const [saveToNotes, setSaveToNotes] = useState(true)

  // Explain Form State
  const [concept, setConcept] = useState('')
  const [explainMode, setExplainMode] = useState<ExplainMode>('simple')

  // UI state
  const [copied, setCopied] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)

  const handleGenerateSummary = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace) return
    setSavedSuccess(false)
    try {
      const res = await generateSummary({
        workspaceId: activeWorkspace.id,
        sourceId: selectedSourceId || undefined,
        type: summaryType,
        saveToNotes,
        modelId: activeModelId || undefined
      })
      if (res.noteId) {
        setSavedSuccess(true)
      }
    } catch {}
  }

  const handleExplainConcept = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace || !concept.trim()) return
    setSavedSuccess(false)
    try {
      await explainConcept({
        workspaceId: activeWorkspace.id,
        concept: concept.trim(),
        mode: explainMode,
        modelId: activeModelId || undefined
      })
    } catch {}
  }

  const handleCopy = () => {
    if (!result?.content) return
    navigator.clipboard.writeText(result.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleSaveExplicitNote = async () => {
    if (!activeWorkspace || !result?.content) return
    try {
      await window.learnTest.notes.create({
        workspaceId: activeWorkspace.id,
        title: result.title || 'Study Concept',
        content: result.content
      })
      setSavedSuccess(true)
    } catch (err) {
      console.error(err)
    }
  }

  if (!activeWorkspace) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-[var(--text-tertiary)] font-mono text-xs">
        SELECT OR INITIALIZE A WORKSPACE TO ACCESS SYNTHESIS TOOLS
      </div>
    )
  }

  const summaryTypes: { id: SummaryType; label: string; desc: string; tag: string }[] = [
    {
      id: 'short',
      label: 'Executive Abstract',
      desc: 'Concise high-yield extraction of principal hypotheses & findings',
      tag: 'BRIEF'
    },
    {
      id: 'detailed',
      label: 'Comprehensive Manuscript Guide',
      desc: 'Complete thematic decomposition with context, mechanics & references',
      tag: 'DETAILED'
    },
    {
      id: 'exam',
      label: 'Exam Revision Compendium',
      desc: 'Core formulas, high-probability test points, definitions, and trap concepts',
      tag: 'REVISION'
    },
    {
      id: 'key_concepts',
      label: 'Terminology & Concept Index',
      desc: 'Strict glossary mapping definitions, relationships, and taxonomies',
      tag: 'GLOSSARY'
    }
  ]

  const explainModes: { id: ExplainMode; label: string; desc: string; icon: typeof Sparkles }[] = [
    {
      id: 'simple',
      label: 'First-Principles Analogy',
      desc: 'Conceptual intuition using intuitive everyday physical analogies',
      icon: Compass
    },
    {
      id: 'deep',
      label: 'Rigorous Formal Deconstruction',
      desc: 'Mathematical rigor, axiomatic formulation, and theoretical mechanics',
      icon: GraduationCap
    },
    {
      id: 'examples',
      label: 'Applied Empirical Scenarios',
      desc: 'Three practical concrete scenarios demonstrating real-world behavior',
      icon: FileText
    }
  ]

  return (
    <div className="h-full flex flex-col p-6 overflow-y-auto select-none">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-[var(--border-subtle)] shrink-0 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-md bg-[var(--surface-raised)] text-[var(--text-tertiary)] border border-[var(--border-subtle)]">
              SYNTHESIS ENGINE
            </span>
          </div>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
            Knowledge Synthesis & Analysis
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-2xl font-sans">
            Compile structured digests, exam revision outlines, and conceptual dissections grounded directly in your primary sources.
          </p>
        </div>

        {/* Tactile Tool Tabs */}
        <div className="inline-flex rounded-lg p-1 bg-[var(--surface)] border border-[var(--border-default)] shrink-0 tactile-surface">
          <button
            onClick={() => {
              setToolTab('summary')
              clearResult()
              setSavedSuccess(false)
            }}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-mono uppercase tracking-wider transition-all tactile-btn ${
              toolTab === 'summary'
                ? 'bg-[var(--surface-raised)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-xs font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Synthesizer
          </button>
          <button
            onClick={() => {
              setToolTab('explain')
              clearResult()
              setSavedSuccess(false)
            }}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-mono uppercase tracking-wider transition-all tactile-btn ${
              toolTab === 'explain'
                ? 'bg-[var(--surface-raised)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-xs font-semibold'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Dissector
          </button>
        </div>
      </div>

      {/* Main Grid: Left Controls / Right Output Document */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 flex-1 min-h-0">
        {/* Left Form Controls */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col space-y-4">
          {toolTab === 'summary' ? (
            <form
              onSubmit={handleGenerateSummary}
              className="bg-[var(--surface)] border border-[var(--border-default)] rounded-md p-5 space-y-4 tactile-surface"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
                <span className="text-xs font-mono font-bold tracking-wider uppercase text-[var(--text-secondary)] flex items-center gap-2">
                  <AlignLeft className="w-3.5 h-3.5" /> Parameters
                </span>
                <span className="font-mono text-[10px] text-[var(--text-tertiary)]">
                  {sources.length} SOURCE{sources.length !== 1 ? 'S' : ''} AVAILABLE
                </span>
              </div>

              {/* Source Scope Selection */}
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                  Source Scope
                </label>
                <select
                  value={selectedSourceId}
                  onChange={(e) => setSelectedSourceId(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] font-sans"
                >
                  <option value="">Full Corpus ({sources.length} indexed files)</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} [{s.type.toUpperCase()}]
                    </option>
                  ))}
                </select>
              </div>

              {/* Synthesis Format */}
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                  Format Profile
                </label>
                <div className="space-y-2">
                  {summaryTypes.map((t) => {
                    const isSelected = summaryType === t.id
                    return (
                      <label
                        key={t.id}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all tactile-btn ${
                          isSelected
                            ? 'bg-[var(--surface-raised)] border-[var(--accent)] text-[var(--text-primary)] shadow-xs'
                            : 'bg-[var(--canvas-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="summaryType"
                          checked={isSelected}
                          onChange={() => setSummaryType(t.id)}
                          className="mt-0.5 text-[var(--accent)] focus:ring-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-[var(--text-primary)]">
                              {t.label}
                            </span>
                            <span className="font-mono text-[9px] uppercase tracking-wider text-[var(--text-tertiary)]">
                              {t.tag}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                            {t.desc}
                          </p>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* Save to Notes Checkbox */}
              <div className="pt-1 border-t border-[var(--border-subtle)]">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={saveToNotes}
                    onChange={(e) => setSaveToNotes(e.target.checked)}
                    className="rounded border-[var(--border-default)] text-[var(--accent)] focus:ring-0"
                  />
                  <span>Archive automatically to Study Notes</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-xs font-mono font-medium tracking-wider uppercase text-white flex items-center justify-center gap-2 transition-all tactile-btn cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Synthesizing...
                  </>
                ) : (
                  <>
                    <BookOpen className="w-4 h-4" /> Synthesize Outline
                  </>
                )}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleExplainConcept}
              className="bg-[var(--surface)] border border-[var(--border-default)] rounded-md p-5 space-y-4 tactile-surface"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
                <span className="text-xs font-mono font-bold tracking-wider uppercase text-[var(--text-secondary)] flex items-center gap-2">
                  <HelpCircle className="w-3.5 h-3.5" /> Concept Target
                </span>
                <span className="font-mono text-[10px] text-[var(--text-tertiary)]">
                  RIGOROUS ANALYSIS
                </span>
              </div>

              {/* Concept Input */}
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                  Concept, Theorem or Entity
                </label>
                <input
                  type="text"
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  placeholder="e.g., Raft Consensus, Loss Functions, Eigenvalues"
                  required
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] font-sans"
                />
              </div>

              {/* Explanation Mode */}
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                  Analytical Depth
                </label>
                <div className="space-y-2">
                  {explainModes.map((m) => {
                    const isSelected = explainMode === m.id
                    const Icon = m.icon
                    return (
                      <label
                        key={m.id}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all tactile-btn ${
                          isSelected
                            ? 'bg-[var(--surface-raised)] border-[var(--accent)] text-[var(--text-primary)] shadow-xs'
                            : 'bg-[var(--canvas-subtle)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="explainMode"
                          checked={isSelected}
                          onChange={() => setExplainMode(m.id)}
                          className="mt-0.5 text-[var(--accent)] focus:ring-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Icon className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                            <span className="text-xs font-medium text-[var(--text-primary)]">
                              {m.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                            {m.desc}
                          </p>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !concept.trim()}
                className="w-full py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-xs font-mono font-medium tracking-wider uppercase text-white flex items-center justify-center gap-2 transition-all tactile-btn cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Dissecting Concept...
                  </>
                ) : (
                  <>
                    <HelpCircle className="w-4 h-4" /> Deconstruct Concept
                  </>
                )}
              </button>
            </form>
          )}

          {error && (
            <div className="p-4 bg-[var(--surface)] border border-[var(--color-danger)]/40 rounded-md space-y-2.5 shadow-sm tactile-surface">
              <div className="flex items-start gap-2 text-xs font-mono text-[var(--color-danger)]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold uppercase tracking-wider">Synthesis Exception</div>
                  <div className="text-[11px] leading-relaxed mt-0.5 break-words font-sans">{error}</div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                  {error.includes('503') || error.includes('demand')
                    ? 'High demand spike detected · Failover active'
                    : 'Execution paused'}
                </span>
                <button
                  type="button"
                  onClick={toolTab === 'summary' ? handleGenerateSummary : handleExplainConcept}
                  disabled={isLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-mono uppercase tracking-wider transition-all tactile-btn cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Output Pane: Academic Manuscript Presentation */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col bg-[var(--surface)] border border-[var(--border-default)] rounded-md overflow-hidden min-h-[440px] tactile-surface">
          {/* Output Toolbar */}
          <div className="h-12 border-b border-[var(--border-subtle)] bg-[var(--surface-raised)] px-5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
                TRANSCRIPT
              </span>
              <span className="text-xs font-semibold text-[var(--text-primary)] truncate font-serif">
                {result ? result.title : 'Awaiting Generation...'}
              </span>
            </div>

            {result && (
              <div className="flex items-center gap-2">
                {savedSuccess && (
                  <span className="text-xs font-mono text-[var(--color-success)] flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> ARCHIVED
                  </span>
                )}
                {!savedSuccess && (
                  <button
                    onClick={handleSaveExplicitNote}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] border border-[var(--border-default)] transition-all tactile-btn cursor-pointer"
                    title="Save to Study Notes"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save Note
                  </button>
                )}
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] border border-[var(--border-default)] transition-all tactile-btn cursor-pointer"
                  title="Copy formatted markdown"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[var(--color-success)]" />
                      COPIED
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      COPY
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Document Content Area */}
          <div className="flex-1 p-8 overflow-y-auto">
            {isLoading ? (
              <div className="h-full flex flex-col items-center justify-center text-[var(--text-tertiary)] space-y-3 py-16">
                <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" />
                <p className="font-mono text-xs uppercase tracking-wider">
                  Synthesizing and structuring study manuscript...
                </p>
              </div>
            ) : result ? (
              <article className="max-w-3xl space-y-4">
                <header className="border-b border-[var(--border-subtle)] pb-4 mb-6">
                  <h2 className="font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                    {result.title}
                  </h2>
                  <div className="flex items-center gap-4 mt-2 font-mono text-[11px] text-[var(--text-tertiary)]">
                    <span>
                      WORDS: <span className="tabular-nums text-[var(--text-secondary)]">{result.content.trim().split(/\s+/).length}</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>~{Math.max(1, Math.ceil(result.content.trim().split(/\s+/).length / 200))} MIN READ</span>
                    </span>
                    <span>•</span>
                    <span>
                      PROFILE: <span className="uppercase text-[var(--text-secondary)]">{toolTab === 'summary' ? summaryType : explainMode}</span>
                    </span>
                  </div>
                </header>

                <div className="prose prose-sm max-w-none text-[var(--text-primary)]">
                  <div className="font-serif text-[15px] leading-relaxed whitespace-pre-wrap selection:bg-[var(--accent)] selection:text-white">
                    {result.content}
                  </div>
                </div>
              </article>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-[var(--text-tertiary)] space-y-4 py-16 text-center max-w-md mx-auto">
                <div className="w-12 h-12 rounded-md border border-[var(--border-default)] bg-[var(--surface-raised)] flex items-center justify-center text-[var(--accent)] tactile-surface">
                  <BookOpen className="w-5 h-5 stroke-1.5" />
                </div>
                <div>
                  <div className="font-serif text-base font-semibold text-[var(--text-primary)]">
                    {toolTab === 'summary' ? 'Ready for Manuscript Synthesis' : 'Ready for Conceptual Deconstruction'}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 font-sans leading-relaxed">
                    {toolTab === 'summary'
                      ? 'Select your format profile and scope on the left, then trigger synthesis to compile structured reference notes.'
                      : 'Enter a theorem, architecture pattern, or algorithm on the left to deconstruct its underlying principles.'}
                  </p>
                </div>

                {toolTab === 'explain' && (
                  <div className="w-full pt-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-2">
                      Suggested Concepts
                    </div>
                    <div className="flex flex-wrap gap-1.5 justify-center">
                      {[
                        'Distributed Consensus (Raft/Paxos)',
                        'Backpropagation in Neural Networks',
                        'CAP Theorem & Eventual Consistency',
                        'Vector Embeddings & Cosine Distance'
                      ].map((sample, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setConcept(sample)
                          }}
                          className="px-2.5 py-1 rounded-md bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer tactile-btn"
                        >
                          → {sample}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
