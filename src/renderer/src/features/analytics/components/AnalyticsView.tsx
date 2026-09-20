import React, { useEffect } from 'react'
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  TrendingUp,
  Target
} from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useAnalyticsStore } from '../store/analyticsStore'

export const AnalyticsView: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const { analytics, isLoading, error, loadAnalytics, recordSession } = useAnalyticsStore()

  useEffect(() => {
    if (activeWorkspace) {
      loadAnalytics(activeWorkspace.id)
    }
  }, [activeWorkspace])

  if (!activeWorkspace) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-[var(--text-tertiary)] font-mono text-xs">
        SELECT OR INITIALIZE A WORKSPACE TO ACCESS ANALYTICS LEDGER
      </div>
    )
  }

  const formatStudyTime = (minutes: number) => {
    if (!minutes || minutes <= 0) return '0m'
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    if (hours === 0) return `${mins}m`
    return `${hours}h ${mins}m`
  }

  return (
    <div className="h-full flex flex-col p-6 md:p-8 overflow-y-auto select-none bg-[var(--canvas)]">
      {/* Ledger Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between pb-5 border-b border-[var(--border-subtle)] shrink-0 gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-md bg-[var(--surface-raised)] text-[var(--text-tertiary)] border border-[var(--border-subtle)]">
              EVALUATION TELEMETRY
            </span>
          </div>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Performance Ledger &amp; Error Audit
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-2xl font-sans">
            Cumulative study session telemetry, empirical accuracy gradients across difficulty strata, and comprehensive itemized audit of flagged misconceptions.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-[var(--surface)] p-0.5 rounded-lg border border-[var(--border-default)] text-xs font-mono">
            <button
              onClick={() => activeWorkspace && recordSession(activeWorkspace.id, 900)}
              className="px-2.5 py-1 rounded hover:bg-[var(--surface-raised)] text-[var(--text-primary)] transition-all cursor-pointer"
              title="Log 15 minutes of focused study"
            >
              +15m
            </button>
            <button
              onClick={() => activeWorkspace && recordSession(activeWorkspace.id, 1800)}
              className="px-2.5 py-1 rounded hover:bg-[var(--surface-raised)] text-[var(--text-primary)] transition-all cursor-pointer"
              title="Log 30 minutes of focused study"
            >
              +30m
            </button>
            <button
              onClick={() => activeWorkspace && recordSession(activeWorkspace.id, 3600)}
              className="px-2.5 py-1 rounded hover:bg-[var(--surface-raised)] text-[var(--text-primary)] transition-all cursor-pointer"
              title="Log 60 minutes of focused study"
            >
              +1h
            </button>
          </div>

          <button
            onClick={() => activeWorkspace && loadAnalytics(activeWorkspace.id)}
            className="p-2 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-default)] transition-all tactile-btn cursor-pointer"
            title="Refresh Ledger"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[var(--accent)]' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3.5 bg-red-950/20 border border-[var(--color-danger)] rounded-md text-xs font-mono text-[var(--color-danger)]">
          ERROR: {error}
        </div>
      )}

      {/* KPI Stats Ledger: Tabular segment block with smoother corners */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-[var(--border-default)] border border-[var(--border-default)] rounded-lg mt-6 overflow-hidden tactile-surface">
        {/* Total Study Time */}
        <div className="bg-[var(--surface)] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[var(--text-tertiary)] font-mono text-[10px] uppercase tracking-wider mb-2">
            <span>STUDY DURATION</span>
            <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {formatStudyTime(analytics?.totalStudyTimeMinutes || 0)}
          </div>
          <div className="font-mono text-[10px] text-[var(--text-tertiary)] mt-1 uppercase">
            LOGGED SESSIONS
          </div>
        </div>

        {/* Tests Completed */}
        <div className="bg-[var(--surface)] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[var(--text-tertiary)] font-mono text-[10px] uppercase tracking-wider mb-2">
            <span>EXAMINATIONS</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-local)]" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {analytics?.testsCompleted || 0}
          </div>
          <div className="font-mono text-[10px] text-[var(--text-tertiary)] mt-1 uppercase">
            {analytics?.questionsAnswered || 0} ITEMS ANSWERED
          </div>
        </div>

        {/* Average Score */}
        <div className="bg-[var(--surface)] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[var(--text-tertiary)] font-mono text-[10px] uppercase tracking-wider mb-2">
            <span>MEAN ACCURACY</span>
            <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {analytics?.averageScorePercentage || 0}%
          </div>
          <div className="font-mono text-[10px] text-[var(--text-tertiary)] mt-1 uppercase">
            ALL ASSESSMENTS
          </div>
        </div>

        {/* Flashcard Retention */}
        <div className="bg-[var(--surface)] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[var(--text-tertiary)] font-mono text-[10px] uppercase tracking-wider mb-2">
            <span>RETENTION RATE</span>
            <Target className="w-3.5 h-3.5 text-[var(--color-warning)]" />
          </div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
            {analytics?.retentionRatePercentage || 0}%
          </div>
          <div className="font-mono text-[10px] text-[var(--text-tertiary)] mt-1 uppercase">
            {analytics?.flashcardsReviewed || 0} DRILLS LOGGED
          </div>
        </div>
      </div>

      {/* Accuracy By Difficulty Strata */}
      <div className="mt-6 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg p-6 tactile-surface">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3 mb-4">
          <span className="font-mono text-xs font-bold tracking-wider uppercase text-[var(--text-secondary)] flex items-center gap-2">
            <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Empirical Accuracy Gradient by Stratum</span>
          </span>
          <span className="font-mono text-[10px] text-[var(--text-tertiary)] uppercase">
            ACTIVE EVALUATION METRICS
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Easy */}
          <div className="p-4 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-md tactile-surface">
            <div className="flex items-center justify-between text-xs font-mono mb-2">
              <span className="text-[var(--text-secondary)] uppercase tracking-wider">Elementary</span>
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                {analytics?.accuracyByDifficulty.easy ?? 100}%
              </span>
            </div>
            <div className="w-full h-2 bg-[var(--surface-raised)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--color-success)] transition-all duration-500 rounded-full"
                style={{ width: `${analytics?.accuracyByDifficulty.easy ?? 100}%` }}
              />
            </div>
          </div>

          {/* Medium */}
          <div className="p-4 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-md tactile-surface">
            <div className="flex items-center justify-between text-xs font-mono mb-2">
              <span className="text-[var(--text-secondary)] uppercase tracking-wider">Intermediate</span>
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                {analytics?.accuracyByDifficulty.medium ?? 100}%
              </span>
            </div>
            <div className="w-full h-2 bg-[var(--surface-raised)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--color-warning)] transition-all duration-500 rounded-full"
                style={{ width: `${analytics?.accuracyByDifficulty.medium ?? 100}%` }}
              />
            </div>
          </div>

          {/* Hard */}
          <div className="p-4 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-md tactile-surface">
            <div className="flex items-center justify-between text-xs font-mono mb-2">
              <span className="text-[var(--text-secondary)] uppercase tracking-wider">Advanced / Rigorous</span>
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                {analytics?.accuracyByDifficulty.hard ?? 100}%
              </span>
            </div>
            <div className="w-full h-2 bg-[var(--surface-raised)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--color-danger)] transition-all duration-500 rounded-full"
                style={{ width: `${analytics?.accuracyByDifficulty.hard ?? 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Weak Areas Engine — Itemized Mistake Review */}
      <div className="mt-6 flex-1 min-h-0">
        <div className="flex items-center justify-between mb-3 border-b border-[var(--border-subtle)] pb-2.5">
          <div className="flex items-center gap-2">
            <Target className="w-3.5 h-3.5 text-[var(--accent)]" />
            <h2 className="font-mono text-xs font-bold tracking-wider uppercase text-[var(--text-secondary)]">
              Targeted Error Audit &amp; Misconception Log
            </h2>
          </div>
          <span className="font-mono text-[10px] text-[var(--text-tertiary)] uppercase">
            {analytics?.weakAreas?.length || 0} FLAGGED CONCEPT{analytics?.weakAreas?.length !== 1 ? 'S' : ''}
          </span>
        </div>

        {analytics && analytics.weakAreas && analytics.weakAreas.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analytics.weakAreas.map((item, idx) => (
              <div
                key={idx}
                className="bg-[var(--surface)] border border-[var(--border-default)] rounded-lg p-5 flex flex-col justify-between transition-all tactile-surface shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-md bg-[var(--surface-raised)] border border-[var(--border-default)] text-[var(--text-secondary)]">
                      DIFFICULTY: {item.difficulty?.toUpperCase() || 'MEDIUM'}
                    </span>
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0" />
                  </div>

                  <h3 className="font-serif text-sm font-medium text-[var(--text-primary)] leading-snug">
                    {item.question}
                  </h3>

                  <div className="mt-3 space-y-2 text-xs font-mono">
                    {item.userAnswer && (
                      <div className="p-2.5 rounded-md bg-red-950/20 border border-[var(--color-danger)]/30 text-[var(--color-danger)]">
                        <span className="text-[10px] uppercase tracking-wider block opacity-75">Your Response:</span>
                        {item.userAnswer}
                      </div>
                    )}
                    <div className="p-2.5 rounded-md bg-emerald-950/20 border border-[var(--color-success)]/30 text-[var(--color-success)]">
                      <span className="text-[10px] uppercase tracking-wider block opacity-75">Correct Solution:</span>
                      {item.correctAnswer}
                    </div>
                  </div>

                  {item.explanation && (
                    <div className="mt-3 p-3 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-[12px] text-[var(--text-secondary)] leading-relaxed font-sans">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-tertiary)] block mb-1">
                        Rationale &amp; Mechanism:
                      </span>
                      {item.explanation}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-[var(--surface)] border border-[var(--border-default)] rounded-lg p-10 flex flex-col items-center justify-center text-center tactile-surface">
            <CheckCircle2 className="w-10 h-10 text-[var(--color-success)] stroke-1 mb-2.5 opacity-80" />
            <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
              No Deficiencies Flagged
            </h3>
            <p className="text-xs text-[var(--text-secondary)] max-w-sm mt-1 font-sans leading-relaxed">
              All tested concepts currently meet mastery standards. As you proceed with additional evaluations, questions requiring reinforcement will be automatically indexed here.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
