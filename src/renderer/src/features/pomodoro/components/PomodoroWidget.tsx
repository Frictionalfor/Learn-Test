import React, { useState, useRef, useEffect } from 'react'
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Coffee,
  Brain,
  Volume2,
  VolumeX,
  Settings,
  X,
  CheckCircle2
} from 'lucide-react'
import { usePomodoroStore, PomodoroMode } from '../store/pomodoroStore'
import { useWorkspaceStore } from '../../../core/workspaceStore'

export const PomodoroWidget: React.FC = () => {
  const {
    mode,
    status,
    timeLeft,
    focusMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    completedSessions,
    soundEnabled,
    autoStartBreaks,
    start,
    pause,
    reset,
    skip,
    setMode,
    updateSettings,
    toggleSound,
    toggleAutoStartBreaks
  } = usePomodoroStore()

  const { activeWorkspace } = useWorkspaceStore()
  const [isOpen, setIsOpen] = useState(false)
  const [isConfigOpen, setIsConfigOpen] = useState(false)

  // Local config form states
  const [tempFocus, setTempFocus] = useState(focusMinutes)
  const [tempShort, setTempShort] = useState(shortBreakMinutes)
  const [tempLong, setTempLong] = useState(longBreakMinutes)

  const dropdownRef = useRef<HTMLDivElement>(null)

  // Close popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false)
        setIsConfigOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        setIsConfigOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  // Sync config inputs when store values change
  useEffect(() => {
    setTempFocus(focusMinutes)
    setTempShort(shortBreakMinutes)
    setTempLong(longBreakMinutes)
  }, [focusMinutes, shortBreakMinutes, longBreakMinutes])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const getTotalDurationSeconds = () => {
    if (mode === 'focus') return focusMinutes * 60
    if (mode === 'shortBreak') return shortBreakMinutes * 60
    return longBreakMinutes * 60
  }

  const progressPercent = Math.min(
    100,
    Math.max(
      0,
      Math.round(((getTotalDurationSeconds() - timeLeft) / getTotalDurationSeconds()) * 100)
    )
  )

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault()
    updateSettings(tempFocus, tempShort, tempLong)
    setIsConfigOpen(false)
  }

  const currentCycleIndex = completedSessions % 4

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Header Compact Pill */}
      <div
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md border transition-all select-none cursor-pointer tactile-btn ${
          status === 'running'
            ? mode === 'focus'
              ? 'bg-[var(--accent-subtle)] border-[var(--accent)] text-[var(--text-primary)] shadow-xs'
              : 'bg-[var(--color-local)]/15 border-[var(--color-local)] text-[var(--text-primary)] shadow-xs'
            : 'bg-[var(--surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
        onClick={() => setIsOpen(!isOpen)}
        title="Pomodoro Study Desk"
      >
        {mode === 'focus' ? (
          <Brain
            className={`w-3.5 h-3.5 ${
              status === 'running' ? 'text-[var(--accent)] animate-pulse' : 'text-[var(--text-tertiary)]'
            }`}
          />
        ) : (
          <Coffee
            className={`w-3.5 h-3.5 ${
              status === 'running' ? 'text-[var(--color-local)] animate-pulse' : 'text-[var(--text-tertiary)]'
            }`}
          />
        )}

        <span className="font-mono text-xs font-semibold tabular-nums tracking-tight">
          {formatTime(timeLeft)}
        </span>

        <span className="text-[9px] uppercase font-mono font-medium opacity-70 hidden sm:inline">
          {mode === 'focus' ? 'FOCUS' : mode === 'shortBreak' ? 'BREAK' : 'REST'}
        </span>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            if (status === 'running') pause()
            else start()
          }}
          className="p-0.5 rounded hover:bg-[var(--surface-hover)] text-[var(--text-primary)] transition-colors cursor-pointer ml-0.5"
          title={status === 'running' ? 'Pause (Space)' : 'Start'}
        >
          {status === 'running' ? (
            <Pause className="w-3 h-3" />
          ) : (
            <Play className="w-3 h-3 fill-current" />
          )}
        </button>
      </div>

      {/* Expanded Tactile Popover Modal */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-84 bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-5 z-50 tactile-dialog font-sans select-none animate-in fade-in zoom-in-95 duration-100">
          {/* Popover Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] mb-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-default)] flex items-center justify-center text-[var(--accent)]">
                <Timer className="w-3.5 h-3.5" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-xs text-[var(--text-primary)] leading-none">
                  Pomodoro Study Desk
                </h3>
                <span className="text-[9px] font-mono text-[var(--text-tertiary)] uppercase tracking-wider">
                  DELIBERATE FOCUS
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsConfigOpen(!isConfigOpen)}
                className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
                  isConfigOpen
                    ? 'bg-[var(--surface-raised)] border-[var(--border-default)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                }`}
                title="Configure intervals"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={toggleSound}
                className="p-1.5 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                title={soundEnabled ? 'Chime sound enabled' : 'Muted'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-[var(--accent)]" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsOpen(false)
                  setIsConfigOpen(false)
                }}
                className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Configuration Drawer */}
          {isConfigOpen ? (
            <form onSubmit={handleSaveSettings} className="space-y-3 font-sans pb-1">
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] font-semibold mb-2">
                CUSTOM INTERVAL DURATIONS
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-[var(--text-secondary)] mb-1">
                    Focus (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={tempFocus}
                    onChange={(e) => setTempFocus(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-2 py-1.5 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs font-mono text-[var(--text-primary)] text-center focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--text-secondary)] mb-1">
                    Short (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={tempShort}
                    onChange={(e) => setTempShort(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-2 py-1.5 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs font-mono text-[var(--text-primary)] text-center focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-[var(--text-secondary)] mb-1">
                    Long (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={tempLong}
                    onChange={(e) => setTempLong(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-2 py-1.5 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs font-mono text-[var(--text-primary)] text-center focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoStartBreaks}
                    onChange={toggleAutoStartBreaks}
                    className="rounded border-[var(--border-default)] text-[var(--accent)]"
                  />
                  <span>Auto-start breaks</span>
                </label>

                <button
                  type="submit"
                  className="px-3 py-1 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-mono uppercase tracking-wider transition-all tactile-btn cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Mode Selection Tabs */}
              <div className="grid grid-cols-3 gap-1 bg-[var(--canvas-subtle)] p-1 rounded-md border border-[var(--border-subtle)] text-xs font-mono mb-4">
                {(['focus', 'shortBreak', 'longBreak'] as PomodoroMode[]).map((m) => {
                  const isCurrent = mode === m
                  const label =
                    m === 'focus'
                      ? `Focus (${focusMinutes}m)`
                      : m === 'shortBreak'
                      ? `Break (${shortBreakMinutes}m)`
                      : `Rest (${longBreakMinutes}m)`

                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`py-1.5 rounded-lg text-center transition-all cursor-pointer text-[11px] ${
                        isCurrent
                          ? 'bg-[var(--surface)] text-[var(--text-primary)] font-semibold shadow-xs border border-[var(--border-default)]'
                          : 'text-[var(--text-tertiary)] hover:text-[var(--text-primary)] border border-transparent'
                      }`}
                    >
                      {label}
                    </button>
                  )
                })}
              </div>

              {/* Large Scholarly Countdown Plane */}
              <div className="py-4 px-6 rounded-lg bg-[var(--canvas-subtle)] border border-[var(--border-default)] flex flex-col items-center justify-center text-center tactile-surface relative overflow-hidden">
                {/* Progress bar background fill */}
                <div
                  className={`absolute bottom-0 left-0 top-0 opacity-10 transition-all duration-1000 ${
                    mode === 'focus' ? 'bg-[var(--accent)]' : 'bg-[var(--color-local)]'
                  }`}
                  style={{ width: `${progressPercent}%` }}
                />

                <div className="relative z-10 space-y-1">
                  <div className="font-mono text-4xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                    {formatTime(timeLeft)}
                  </div>

                  <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-tertiary)] flex items-center justify-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        status === 'running'
                          ? 'bg-[var(--accent)] animate-pulse'
                          : 'bg-[var(--text-tertiary)]'
                      }`}
                    />
                    <span>{status === 'running' ? 'IN PROGRESS' : status === 'paused' ? 'PAUSED' : 'READY'}</span>
                  </div>
                </div>
              </div>

              {/* Cycle Dots */}
              <div className="flex items-center justify-between mt-3 px-1">
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2, 3].map((dotIdx) => {
                    const isCompleted = dotIdx < currentCycleIndex
                    const isCurrent = dotIdx === currentCycleIndex && status === 'running' && mode === 'focus'
                    return (
                      <div
                        key={dotIdx}
                        className={`w-2.5 h-2.5 rounded-full border transition-all ${
                          isCompleted
                            ? 'bg-[var(--accent)] border-[var(--accent)]'
                            : isCurrent
                            ? 'border-[var(--accent)] bg-[var(--accent)]/30 animate-pulse'
                            : 'border-[var(--border-default)] bg-[var(--canvas-subtle)]'
                        }`}
                        title={`Cycle session ${dotIdx + 1} of 4`}
                      />
                    )
                  })}
                </div>

                <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase tabular-nums">
                  Session {currentCycleIndex + 1} of 4 ({completedSessions} done)
                </span>
              </div>

              {/* Primary Controls */}
              <div className="flex items-center gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => {
                    if (status === 'running') pause()
                    else start()
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md font-mono text-xs uppercase tracking-wider font-semibold text-white transition-all tactile-btn cursor-pointer shadow-xs ${
                    status === 'running'
                      ? 'bg-[var(--color-warning)] hover:opacity-90'
                      : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
                  }`}
                >
                  {status === 'running' ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{status === 'paused' ? 'Resume' : 'Start Focus'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={reset}
                  className="p-2.5 rounded-md bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
                  title="Reset interval"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={skip}
                  className="p-2.5 rounded-md bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
                  title="Skip to next mode"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              {/* Automatic Telemetry Notice */}
              <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-tertiary)] flex items-center justify-between">
                <span className="flex items-center gap-1 text-[var(--color-local)]">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>Auto-logs to Performance Ledger</span>
                </span>
                {activeWorkspace && (
                  <span className="truncate max-w-[110px] text-[var(--text-secondary)] font-sans">
                    {activeWorkspace.name}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
