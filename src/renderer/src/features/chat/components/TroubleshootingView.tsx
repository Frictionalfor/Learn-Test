import React, { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Check, ClipboardList, Loader2, Plus, RotateCw, Trash2 } from 'lucide-react'
import { useModelStore } from '../../../core/modelStore'
import { useSourceStore } from '../../sources/store/sourceStore'
import type {
  CreateTroubleshootingCaseDTO,
  TroubleshootingCase,
  TroubleshootingStatus
} from '@shared/types/troubleshooting'
import { Prose } from '../../../common/Prose'

interface TroubleshootingViewProps {
  workspaceId: string
}

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

export const TroubleshootingView: React.FC<TroubleshootingViewProps> = ({ workspaceId }) => {
  const { activeModelId, privacyMode } = useModelStore()
  const { selectedSourceIds } = useSourceStore()
  const workspaceRef = useRef(workspaceId)
  const [cases, setCases] = useState<TroubleshootingCase[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [problem, setProblem] = useState('')
  const [expectedBehavior, setExpectedBehavior] = useState('')
  const [observedBehavior, setObservedBehavior] = useState('')
  const [outcome, setOutcome] = useState('')
  const [status, setStatus] = useState<TroubleshootingStatus>('open')

  const selectedCase = cases.find((item) => item.id === selectedId) ?? null

  useEffect(() => {
    workspaceRef.current = workspaceId
    setCases([])
    setSelectedId(null)
    setIsCreating(false)
    setIsLoading(true)
    setIsSaving(false)
    setIsAnalyzing(false)
    setError(null)
    let active = true
    window.learnTest.troubleshooting.list(workspaceId)
      .then((list) => {
        if (!active) return
        setCases(list)
        setSelectedId(list[0]?.id ?? null)
      })
      .catch((err: unknown) => {
        if (active) setError(errorText(err))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [workspaceId])

  useEffect(() => {
    setOutcome(selectedCase?.outcome ?? '')
    setStatus(selectedCase?.status ?? 'open')
  }, [selectedId, selectedCase?.outcome, selectedCase?.status])

  const updateCase = (updated: TroubleshootingCase) => {
    if (workspaceRef.current !== workspaceId) return
    setCases((items) => [updated, ...items.filter((item) => item.id !== updated.id)])
  }

  const analyze = async (item: TroubleshootingCase) => {
    setIsAnalyzing(true)
    setError(null)
    try {
      const updated = await window.learnTest.troubleshooting.analyze(item.id, {
        workspaceId,
        modelId: activeModelId || undefined,
        sourceIds: selectedSourceIds.length > 0 ? selectedSourceIds : undefined,
        useLocalOnly: privacyMode
      })
      updateCase(updated)
    } catch (err: unknown) {
      if (workspaceRef.current === workspaceId) {
        setError(`Investigation saved, but AI analysis failed: ${errorText(err)}`)
      }
    } finally {
      if (workspaceRef.current === workspaceId) setIsAnalyzing(false)
    }
  }

  const createCase = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim() || !problem.trim() || isSaving) return
    setIsSaving(true)
    setError(null)
    const dto: CreateTroubleshootingCaseDTO = {
      workspaceId,
      title: title.trim(),
      problem: problem.trim(),
      expectedBehavior: expectedBehavior.trim(),
      observedBehavior: observedBehavior.trim()
    }
    try {
      const created = await window.learnTest.troubleshooting.create(dto)
      if (workspaceRef.current !== workspaceId) return
      setCases((items) => [created, ...items])
      setSelectedId(created.id)
      setTitle('')
      setProblem('')
      setExpectedBehavior('')
      setObservedBehavior('')
      setIsCreating(false)
      await analyze(created)
    } catch (err: unknown) {
      if (workspaceRef.current === workspaceId) setError(errorText(err))
    } finally {
      if (workspaceRef.current === workspaceId) setIsSaving(false)
    }
  }

  const saveProgress = async () => {
    if (!selectedCase || isSaving) return
    setIsSaving(true)
    setError(null)
    try {
      updateCase(await window.learnTest.troubleshooting.update(selectedCase.id, workspaceId, {
        status,
        outcome
      }))
    } catch (err: unknown) {
      if (workspaceRef.current === workspaceId) setError(errorText(err))
    } finally {
      if (workspaceRef.current === workspaceId) setIsSaving(false)
    }
  }

  const deleteCase = async () => {
    if (!selectedCase || isSaving || !confirm(`Delete "${selectedCase.title}" and its investigation history?`)) return
    setIsSaving(true)
    setError(null)
    try {
      await window.learnTest.troubleshooting.delete(selectedCase.id, workspaceId)
      if (workspaceRef.current !== workspaceId) return
      const remaining = cases.filter((item) => item.id !== selectedCase.id)
      setCases(remaining)
      setSelectedId(remaining[0]?.id ?? null)
    } catch (err: unknown) {
      if (workspaceRef.current === workspaceId) setError(errorText(err))
    } finally {
      if (workspaceRef.current === workspaceId) setIsSaving(false)
    }
  }

  return (
    <div className="h-full grid grid-cols-[260px_minmax(0,1fr)] bg-[var(--canvas)]">
      <aside className="min-h-0 flex flex-col border-r border-[var(--border-subtle)] bg-[var(--surface)]">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] p-3.5">
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">Project investigations</div>
            <div className="mt-1 text-[11px] text-[var(--text-secondary)]">{cases.length} saved</div>
          </div>
          <button
            type="button"
            disabled={isAnalyzing || isSaving}
            onClick={() => {
              setIsCreating(true)
              setSelectedId(null)
              setError(null)
            }}
            className="flex items-center gap-1 rounded-md border border-[var(--border-default)] bg-[var(--surface-raised)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
          >
            <Plus className="h-3 w-3 text-[var(--accent)]" /> New
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 p-6 text-xs text-[var(--text-tertiary)]">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading investigations…
            </div>
          ) : cases.length === 0 ? (
            <p className="p-5 text-center text-xs leading-relaxed text-[var(--text-tertiary)]">
              No investigations yet. Create one to diagnose a project problem.
            </p>
          ) : cases.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isAnalyzing || isSaving}
              onClick={() => {
                setSelectedId(item.id)
                setIsCreating(false)
                setError(null)
              }}
              className={`w-full rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                selectedId === item.id
                  ? 'border-[var(--border-strong)] bg-[var(--surface-raised)]'
                  : 'border-transparent hover:bg-[var(--surface-hover)]'
              }`}
            >
              <span className="block truncate text-xs font-medium text-[var(--text-primary)]">{item.title}</span>
              <span className="mt-1 block truncate text-[11px] text-[var(--text-tertiary)]">{item.problem}</span>
              <span className={`mt-2 inline-flex rounded px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                item.status === 'resolved'
                  ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]'
                  : 'bg-[var(--accent)]/10 text-[var(--accent)]'
              }`}>
                {item.status}
              </span>
            </button>
          ))}
        </div>
      </aside>

      <main className="min-h-0 overflow-y-auto p-5 md:p-8">
        <div className="mx-auto max-w-3xl space-y-5">
          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-md border border-[var(--color-danger)] bg-[var(--color-danger)]/10 p-3 text-xs text-[var(--color-danger)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {isCreating ? (
            <form onSubmit={createCase} className="space-y-4">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">New investigation</h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">Describe the failure; the selected model will search this workspace’s sources for relevant evidence.</p>
              </div>
              <label className="block space-y-1.5 text-xs text-[var(--text-secondary)]">
                Investigation title
                <input required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text-primary)]" placeholder="Build fails after updating dependencies" />
              </label>
              <label className="block space-y-1.5 text-xs text-[var(--text-secondary)]">
                What problem are you seeing?
                <textarea required maxLength={8000} value={problem} onChange={(e) => setProblem(e.target.value)} rows={5} className="w-full resize-y rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text-primary)]" placeholder="Include the relevant error message, what you were doing, and what you already tried. Remove credentials and private data." />
              </label>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block space-y-1.5 text-xs text-[var(--text-secondary)]">
                  What did you expect?
                  <textarea maxLength={4000} value={expectedBehavior} onChange={(e) => setExpectedBehavior(e.target.value)} rows={3} className="w-full resize-y rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text-primary)]" />
                </label>
                <label className="block space-y-1.5 text-xs text-[var(--text-secondary)]">
                  What happened instead?
                  <textarea maxLength={4000} value={observedBehavior} onChange={(e) => setObservedBehavior(e.target.value)} rows={3} className="w-full resize-y rounded-md border border-[var(--border-default)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text-primary)]" />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsCreating(false)} className="rounded-md border border-[var(--border-default)] px-3 py-2 text-xs text-[var(--text-secondary)]">Cancel</button>
                <button type="submit" disabled={!title.trim() || !problem.trim() || isSaving} className="flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white disabled:opacity-50">
                  {isSaving || isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ClipboardList className="h-3.5 w-3.5" />}
                  Save and diagnose
                </button>
              </div>
            </form>
          ) : selectedCase ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)]">{selectedCase.title}</h2>
                  <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                    Updated {new Date(selectedCase.updatedAt).toLocaleString()}
                    {selectedCase.modelId ? ` · ${selectedCase.modelId}` : ''}
                  </p>
                </div>
                <button type="button" onClick={deleteCase} disabled={isSaving || isAnalyzing} className="flex items-center gap-1.5 rounded-md border border-[var(--border-default)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--color-danger)]">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
              <section className="space-y-2 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Reported problem</h3>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-primary)]">{selectedCase.problem}</p>
                {selectedCase.expectedBehavior && <p className="text-xs text-[var(--text-secondary)]"><strong>Expected:</strong> {selectedCase.expectedBehavior}</p>}
                {selectedCase.observedBehavior && <p className="text-xs text-[var(--text-secondary)]"><strong>Observed:</strong> {selectedCase.observedBehavior}</p>}
              </section>
              <section className="rounded-lg border border-[var(--border-default)] bg-[var(--surface)] p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Diagnosis and checklist</h3>
                  <button type="button" onClick={() => void analyze(selectedCase)} disabled={isAnalyzing || isSaving} className="flex items-center gap-1.5 text-xs text-[var(--accent)] disabled:opacity-50">
                    {isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCw className="h-3.5 w-3.5" />}
                    {selectedCase.analysis ? 'Analyze again' : 'Retry diagnosis'}
                  </button>
                </div>
                {selectedCase.analysis ? (
                  <div className="prose-chat text-sm leading-relaxed text-[var(--text-primary)]"><Prose content={selectedCase.analysis} /></div>
                ) : (
                  <p className="text-xs text-[var(--text-tertiary)]">
                    {isAnalyzing ? 'Searching workspace sources and preparing a safe diagnostic checklist…' : 'No analysis yet. Retry diagnosis when an AI model is configured.'}
                  </p>
                )}
              </section>
              <section className="space-y-3 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">Progress and outcome</h3>
                <label className="block space-y-1 text-xs text-[var(--text-secondary)]">
                  Status
                  <select value={status} onChange={(e) => setStatus(e.target.value as TroubleshootingStatus)} className="block rounded-md border border-[var(--border-default)] bg-[var(--canvas)] px-3 py-2 text-xs text-[var(--text-primary)]">
                    <option value="open">Open</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </label>
                <label className="block space-y-1 text-xs text-[var(--text-secondary)]">
                  What did you try, and what happened?
                  <textarea maxLength={4000} value={outcome} onChange={(e) => setOutcome(e.target.value)} rows={4} className="w-full resize-y rounded-md border border-[var(--border-default)] bg-[var(--canvas)] px-3 py-2.5 text-sm text-[var(--text-primary)]" placeholder="Record each step and its result so you can continue this investigation later." />
                </label>
                <div className="flex justify-end">
                  <button type="button" onClick={() => void saveProgress()} disabled={isSaving || isAnalyzing} className="flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-white disabled:opacity-50">
                    {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Save progress
                  </button>
                </div>
              </section>
            </>
          ) : (
            <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
              <ClipboardList className="h-8 w-8 text-[var(--accent)]" />
              <h2 className="mt-3 font-serif text-lg font-semibold text-[var(--text-primary)]">Troubleshoot a project problem</h2>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
                Each investigation is saved in this workspace. The assistant uses your selected model and can ground its checklist in workspace sources. It will not run commands or claim to have tested your project.
              </p>
              <button type="button" onClick={() => setIsCreating(true)} className="mt-4 flex items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white">
                <Plus className="h-3.5 w-3.5" /> Start investigation
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
