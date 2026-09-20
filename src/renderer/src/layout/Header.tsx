import React, { useState, useRef, useEffect } from 'react'
import {
  ShieldCheck,
  ShieldAlert,
  Folder,
  Settings,
  Search,
  Sun,
  Moon,
  Monitor,
  RefreshCw,
  Cpu,
  ChevronDown,
  Check,
  Server,
  Cloud,
  Lock,
  ArrowRight
} from 'lucide-react'
import { useWorkspaceStore } from '../core/workspaceStore'
import { useModelStore } from '../core/modelStore'
import { useThemeStore } from '../core/themeStore'
import { PomodoroWidget } from '../features/pomodoro/components/PomodoroWidget'

interface HeaderProps {
  onOpenSettings: () => void
  onOpenWorkspaces: () => void
  onOpenCommandPalette: () => void
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSettings,
  onOpenWorkspaces,
  onOpenCommandPalette
}) => {
  const { activeWorkspace, stats } = useWorkspaceStore()
  const {
    providers,
    models,
    activeModelId,
    setActiveModelId,
    privacyMode,
    setPrivacyMode,
    detectLocalModels,
    isDetecting
  } = useModelStore()
  const { themeMode, isDark, cycleTheme } = useThemeStore()

  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const activeModel = models.find((m) => m.id === activeModelId)
  const isOllama = activeModel?.providerId === 'ollama' || activeModel?.id.startsWith('ollama:')

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsModelDropdownOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsModelDropdownOpen(false)
      }
    }
    if (isModelDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isModelDropdownOpen])

  const getThemeIcon = () => {
    if (themeMode === 'system') return <Monitor className="w-3.5 h-3.5" />
    if (themeMode === 'dark') return <Moon className="w-3.5 h-3.5" />
    return <Sun className="w-3.5 h-3.5" />
  }

  const getThemeTooltip = () => {
    if (themeMode === 'system') return `System Auto (${isDark ? 'Dark' : 'Light'}) — Click to switch`
    if (themeMode === 'dark') return 'Ink (Dark) — Click to switch'
    return 'Parchment (Light) — Click to switch'
  }

  const localModels = models.filter((m) => m.source === 'local')
  const cloudModels = models.filter((m) => m.source !== 'local')

  return (
    <header className="h-12 border-b border-[var(--border-subtle)] bg-[var(--canvas-subtle)] px-4 flex items-center justify-between shrink-0 select-none">
      {/* Left: Workspace & Search trigger */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={onOpenWorkspaces}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] transition-colors text-xs font-medium text-[var(--text-primary)] tactile-btn cursor-pointer"
          title="Switch active workspace"
        >
          <Folder className="w-3.5 h-3.5 text-[var(--accent)]" />
          <span className="max-w-[170px] truncate font-serif">
            {activeWorkspace ? activeWorkspace.name : 'Select Workspace'}
          </span>
        </button>

        <button
          onClick={onOpenCommandPalette}
          className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition-colors text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] tactile-btn cursor-pointer"
          title="Search workspace (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
          <span className="hidden sm:inline text-xs font-sans">Search...</span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] font-mono text-[9px] text-[var(--text-tertiary)]">
            ⌘K
          </kbd>
        </button>

        {stats && (
          <div className="hidden lg:flex items-center gap-2.5 text-[11px] font-mono text-[var(--text-tertiary)] pl-2 border-l border-[var(--border-subtle)]">
            <span className="tabular-nums">{stats.sourceCount} sources</span>
            <span>·</span>
            <span className="tabular-nums">{stats.testCount} tests</span>
            <span>·</span>
            <span className="tabular-nums">{stats.flashcardCount} cards</span>
          </div>
        )}
      </div>

      {/* Right: Pomodoro, Model Status, Privacy Mode, Theme & Settings */}
      <div className="flex items-center gap-2">
        {/* Pomodoro Focus Desk */}
        <PomodoroWidget />

        <div className="h-4 w-px bg-[var(--border-subtle)] mx-0.5" />

        {/* Local-Only Privacy Mode Toggle */}
        <button
          onClick={() => setPrivacyMode(!privacyMode)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors border tactile-btn cursor-pointer ${
            privacyMode
              ? 'bg-[var(--color-local)]/15 border-[var(--color-local)]/40 text-[var(--color-local)] font-medium'
              : 'bg-[var(--surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
          title={
            privacyMode
              ? 'Privacy Mode Active: Cloud transmissions strictly blocked'
              : 'Standard Mode: Cloud & local models permitted'
          }
        >
          {privacyMode ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>LOCAL ONLY</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
              <span>NETWORK ON</span>
            </>
          )}
        </button>

        {/* Interactive Tactile Model Status Pill & Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md bg-[var(--surface)] border transition-all tactile-surface cursor-pointer text-left ${
              isOllama
                ? 'border-[var(--color-local)]/40 hover:border-[var(--color-local)]/70 text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] text-[var(--text-secondary)]'
            }`}
            title="Click to switch active inference model"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                activeModel?.source === 'local'
                  ? 'bg-[var(--color-local)] animate-pulse'
                  : 'bg-[var(--color-cloud)]'
              }`}
            />
            <Cpu className="w-3 h-3 text-[var(--text-tertiary)] shrink-0" />
            <span className="max-w-[140px] truncate text-xs font-mono font-medium text-[var(--text-primary)]">
              {activeModel ? activeModel.displayName || activeModel.modelId : 'Select Model'}
            </span>
            <span
              className={`text-[9px] uppercase font-mono px-1 py-0.2 rounded border shrink-0 ${
                activeModel?.source === 'local'
                  ? 'text-[var(--color-local)] border-[var(--color-local)]/30 bg-[var(--canvas-subtle)]'
                  : 'text-[var(--color-cloud)] border-[var(--color-cloud)]/30 bg-[var(--canvas-subtle)]'
              }`}
            >
              {isOllama ? 'OLLAMA' : activeModel?.source || 'NONE'}
            </span>
            <ChevronDown className={`w-3 h-3 text-[var(--text-tertiary)] transition-transform duration-150 ${isModelDropdownOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Model Switcher Popover */}
          {isModelDropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-80 bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-2 z-50 tactile-dialog font-sans animate-in fade-in zoom-in-95 duration-100">
              {/* Header */}
              <div className="px-2 py-1.5 flex items-center justify-between border-b border-[var(--border-subtle)] mb-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] font-semibold">
                  Inference Engine
                </span>
                <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                  {models.length} available
                </span>
              </div>

              {privacyMode && (
                <div className="mx-1 mb-2 px-2.5 py-1.5 rounded-md bg-[var(--color-local)]/10 border border-[var(--color-local)]/30 text-[11px] font-mono text-[var(--color-local)] flex items-center gap-1.5">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Privacy Mode active: Cloud engines disabled</span>
                </div>
              )}

              {/* Models List */}
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5">
                {/* Local Models Section */}
                {localModels.length > 0 ? (
                  <div>
                    <div className="px-2 py-1 text-[9px] font-mono uppercase tracking-wider text-[var(--color-local)] flex items-center gap-1">
                      <Server className="w-2.5 h-2.5" />
                      <span>Local Hardware ({localModels.length})</span>
                    </div>
                    <div className="space-y-0.5">
                      {localModels.map((m) => {
                        const isSelected = m.id === activeModelId
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setActiveModelId(m.id)
                              setIsModelDropdownOpen(false)
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors text-left cursor-pointer border ${
                              isSelected
                                ? 'bg-[var(--surface-raised)] border-[var(--color-local)]/40 text-[var(--text-primary)] font-medium shadow-xs'
                                : 'border-transparent hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-xs font-mono font-medium text-[var(--text-primary)]">
                                  {m.displayName || m.modelId}
                                </span>
                              </div>
                              <div className="text-[10px] font-mono text-[var(--text-tertiary)] truncate">
                                {m.providerId} · {m.capabilities?.vision ? 'vision · ' : ''}local runtime
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[9px] font-mono uppercase px-1 py-0.5 rounded border border-[var(--color-local)]/30 text-[var(--color-local)] bg-[var(--canvas-subtle)]">
                                LOCAL
                              </span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[var(--color-local)]" />}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                  providers.find((p) => p.id === 'ollama')?.enabled && (
                    <div className="mx-1 my-1.5 p-2 rounded-lg bg-[var(--color-local)]/10 border border-[var(--color-local)]/30 text-[10px] font-mono text-[var(--color-local)] flex items-start gap-1.5">
                      <Server className="w-3 h-3 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold">Ollama Daemon Detected:</span> 0 models pulled yet. Run: <code className="px-1 py-0.5 bg-[var(--canvas-subtle)] rounded text-[var(--text-primary)]">ollama run llama3.2</code>
                      </div>
                    </div>
                  )
                )}

                {/* Cloud Models Section */}
                {cloudModels.length > 0 && (
                  <div className={localModels.length > 0 ? 'pt-1.5 border-t border-[var(--border-subtle)]/70' : ''}>
                    <div className="px-2 py-1 text-[9px] font-mono uppercase tracking-wider text-[var(--color-cloud)] flex items-center gap-1">
                      <Cloud className="w-2.5 h-2.5" />
                      <span>Cloud AI Models ({cloudModels.length})</span>
                    </div>
                    <div className="space-y-0.5">
                      {cloudModels.map((m) => {
                        const isSelected = m.id === activeModelId
                        const isDisabled = privacyMode
                        return (
                          <button
                            key={m.id}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => {
                              if (!isDisabled) {
                                setActiveModelId(m.id)
                                setIsModelDropdownOpen(false)
                              }
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors text-left border ${
                              isDisabled
                                ? 'opacity-40 cursor-not-allowed border-transparent text-[var(--text-tertiary)]'
                                : isSelected
                                ? 'bg-[var(--surface-raised)] border-[var(--accent)]/40 text-[var(--text-primary)] font-medium shadow-xs cursor-pointer'
                                : 'border-transparent hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer'
                            }`}
                            title={isDisabled ? 'Disabled by Privacy Mode' : m.displayName}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="truncate text-xs font-mono font-medium text-[var(--text-primary)]">
                                {m.displayName || m.modelId}
                              </div>
                              <div className="text-[10px] font-mono text-[var(--text-tertiary)] truncate">
                                {m.providerId} · {m.capabilities?.vision ? 'vision · ' : ''}cloud
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[9px] font-mono uppercase px-1 py-0.5 rounded border border-[var(--color-cloud)]/30 text-[var(--color-cloud)] bg-[var(--canvas-subtle)]">
                                {m.providerId.slice(0, 7)}
                              </span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {models.length === 0 && (
                  <div className="p-4 text-center text-[11px] font-mono text-[var(--text-tertiary)]">
                    No models registered yet.
                  </div>
                )}
              </div>

              {/* Bottom Quick Actions */}
              <div className="pt-2 mt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await detectLocalModels()
                  }}
                  disabled={isDetecting}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  title="Detect local Ollama or LM Studio models"
                >
                  <RefreshCw className={`w-3 h-3 ${isDetecting ? 'animate-spin text-[var(--color-local)]' : ''}`} />
                  <span>{isDetecting ? 'Scanning...' : 'Scan Local'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsModelDropdownOpen(false)
                    onOpenSettings()
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono text-[var(--accent)] hover:underline cursor-pointer"
                >
                  <span>Configure Keys</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Scan Local Models Quick Trigger */}
        <button
          onClick={() => detectLocalModels()}
          disabled={isDetecting}
          className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition-colors tactile-btn cursor-pointer"
          title="Scan and auto-detect local Ollama / LM Studio models"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isDetecting ? 'animate-spin text-[var(--color-local)]' : ''}`} />
        </button>

        {/* Adaptive Theme Toggle Button */}
        <button
          onClick={cycleTheme}
          className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition-colors tactile-btn cursor-pointer"
          title={getThemeTooltip()}
        >
          {getThemeIcon()}
        </button>

        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition-colors tactile-btn cursor-pointer"
          title="Hardware, Providers & Model Settings"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  )
}

