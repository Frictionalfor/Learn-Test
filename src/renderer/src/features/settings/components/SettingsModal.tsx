import React, { useEffect, useState } from 'react'
import {
  Settings,
  Key,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  Loader2,
  X,
  Server,
  Plus,
  Eye,
  EyeOff,
  Check,
  RotateCcw
} from 'lucide-react'
import { useModelStore } from '../../../core/modelStore'
import type { ProviderType } from '@shared/types/provider'
import { DeviceSyncPanel } from './DeviceSyncPanel'

interface SettingsModalProps {
  onClose: () => void
}

interface ProviderPreset {
  id: string
  name: string
  type: ProviderType
  defaultEndpoint: string
  keyPlaceholder: string
  keyHint: string
  docsUrl: string
  badge: string
  isLocal: boolean
}

const PROVIDER_PRESETS: Record<string, ProviderPreset> = {
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    type: 'anthropic',
    defaultEndpoint: 'https://api.anthropic.com/v1',
    keyPlaceholder: 'sk-ant-api03-...',
    keyHint: 'Get your key at console.anthropic.com/settings/keys',
    docsUrl: 'https://console.anthropic.com',
    badge: 'Claude 3.5 Sonnet / Haiku',
    isLocal: false
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    type: 'openai',
    defaultEndpoint: 'https://api.openai.com/v1',
    keyPlaceholder: 'sk-proj-...',
    keyHint: 'Get your key at platform.openai.com/api-keys',
    docsUrl: 'https://platform.openai.com',
    badge: 'GPT-4o / GPT-4o-mini / o1',
    isLocal: false
  },
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    type: 'gemini',
    defaultEndpoint: 'https://generativelanguage.googleapis.com/v1beta',
    keyPlaceholder: 'AIzaSy...',
    keyHint: 'Get your free key at aistudio.google.com/app/apikey',
    docsUrl: 'https://aistudio.google.com',
    badge: 'Gemini 2.5 Flash / Pro (Free Tier)',
    isLocal: false
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    type: 'openrouter',
    defaultEndpoint: 'https://openrouter.ai/api/v1',
    keyPlaceholder: 'sk-or-v1-...',
    keyHint: 'Get your key at openrouter.ai/keys (Unified Gateway)',
    docsUrl: 'https://openrouter.ai',
    badge: 'Multi-Provider Router (Claude, Llama, DeepSeek)',
    isLocal: false
  },
  ollama: {
    id: 'ollama',
    name: 'Ollama',
    type: 'ollama',
    defaultEndpoint: 'http://127.0.0.1:11434',
    keyPlaceholder: 'No API key needed for local Ollama',
    keyHint: 'Local daemon running at http://127.0.0.1:11434',
    docsUrl: 'https://ollama.com',
    badge: 'Local Offline Inference',
    isLocal: true
  },
  lmstudio: {
    id: 'lmstudio',
    name: 'LM Studio',
    type: 'lmstudio',
    defaultEndpoint: 'http://127.0.0.1:1234/v1',
    keyPlaceholder: 'No API key needed for local LM Studio',
    keyHint: 'Local OpenAI server at http://127.0.0.1:1234/v1',
    docsUrl: 'https://lmstudio.ai',
    badge: 'Local OpenAI Server',
    isLocal: true
  }
}

interface ActiveConfigState {
  id: string
  name: string
  type: ProviderType
  endpoint: string
  defaultEndpoint: string
  keyPlaceholder: string
  keyHint: string
  isLocal: boolean
  hasCredential?: boolean
  keyName: string
  apiKey: string
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const {
    providers,
    models,
    privacyMode,
    isDetecting,
    loadData,
    setPrivacyMode,
    detectLocalModels,
    testConnection,
    saveCredential,
    configureProvider
  } = useModelStore()

  const [activeSection, setActiveSection] = useState<'providers' | 'models' | 'privacy' | 'sync'>('providers')
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({})
  const [testingId, setTestingId] = useState<string | null>(null)

  // Configure provider dialog state
  const [configState, setConfigState] = useState<ActiveConfigState | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [isSavingAndTesting, setIsSavingAndTesting] = useState(false)
  const [configTestResult, setConfigTestResult] = useState<{ success: boolean; message: string } | null>(null)

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        if (configState) {
          setConfigState(null)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [configState, onClose])

  const handleTest = async (providerId: string) => {
    setTestingId(providerId)
    const res = await testConnection(providerId)
    setTestResults((prev) => ({ ...prev, [providerId]: res }))
    setTestingId(null)
  }

  const openConfigure = (providerId: string) => {
    const existing = providers.find((p) => p.id === providerId)
    const preset = PROVIDER_PRESETS[providerId] || (existing?.type ? PROVIDER_PRESETS[existing.type] : undefined)

    const defaultEndpoint = preset?.defaultEndpoint || (existing?.isLocal ? 'http://127.0.0.1:11434' : 'https://api.openai.com/v1')
    const currentEndpoint = existing?.endpoint || defaultEndpoint

    setConfigTestResult(null)
    setShowPassword(false)
    setConfigState({
      id: existing?.id || providerId,
      name: existing?.name || preset?.name || 'AI Provider',
      type: (existing?.type || preset?.type || 'custom') as ProviderType,
      endpoint: currentEndpoint,
      defaultEndpoint,
      keyPlaceholder: preset?.keyPlaceholder || 'sk-...',
      keyHint: preset?.keyHint || 'Enter your provider API key',
      isLocal: existing ? existing.isLocal : (preset ? preset.isLocal : false),
      hasCredential: existing?.hasCredential,
      keyName: 'Default Key',
      apiKey: ''
    })
  }

  const openCustomProvider = () => {
    setConfigTestResult(null)
    setShowPassword(false)
    setConfigState({
      id: `custom-${Date.now()}`,
      name: 'Custom Server',
      type: 'custom',
      endpoint: 'http://127.0.0.1:8000/v1',
      defaultEndpoint: 'http://127.0.0.1:8000/v1',
      keyPlaceholder: 'Optional secret key if required',
      keyHint: 'OpenAI-compatible server endpoint (vLLM, LiteLLM, Ollama)',
      isLocal: false,
      hasCredential: false,
      keyName: 'Default Key',
      apiKey: ''
    })
  }

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!configState) return

    setIsSavingAndTesting(true)
    setConfigTestResult(null)

    try {
      // 1. Save provider configuration & endpoint
      await configureProvider({
        id: configState.id,
        name: configState.name.trim(),
        type: configState.type,
        endpoint: configState.endpoint.trim(),
        enabled: true
      })

      // 2. Save API key if provided
      if (!configState.isLocal && configState.apiKey.trim()) {
        await saveCredential({
          providerId: configState.id,
          name: configState.keyName.trim() || 'Default Key',
          apiKey: configState.apiKey.trim(),
          isDefault: true
        })
      }

      // 3. Test connection immediately
      const res = await testConnection(configState.id)
      setConfigTestResult(res)
      setTestResults((prev) => ({ ...prev, [configState.id]: res }))
      await loadData()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setConfigTestResult({ success: false, message: `Save failed: ${msg}` })
    } finally {
      setIsSavingAndTesting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-3xl bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl flex flex-col max-h-[85vh] overflow-hidden tactile-dialog">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-raised)]">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[var(--accent)]" />
            <h2 id="settings-modal-title" className="font-serif text-base font-semibold text-[var(--text-primary)]">
              Model Routing & Hardware Control
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section navigation tabs */}
        <div className="flex items-center gap-6 px-6 border-b border-[var(--border-subtle)] bg-[var(--surface)] text-xs font-mono">
          <button
            onClick={() => setActiveSection('providers')}
            className={`py-3 border-b-2 uppercase tracking-wider transition-colors ${
              activeSection === 'providers'
                ? 'border-[var(--accent)] text-[var(--accent)] font-semibold'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Providers & Backends
          </button>
          <button
            onClick={() => setActiveSection('models')}
            className={`py-3 border-b-2 uppercase tracking-wider transition-colors ${
              activeSection === 'models'
                ? 'border-[var(--accent)] text-[var(--accent)] font-semibold'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Registered Models ({models.length})
          </button>
          <button
            onClick={() => setActiveSection('privacy')}
            className={`py-3 border-b-2 uppercase tracking-wider transition-colors ${
              activeSection === 'privacy'
                ? 'border-[var(--accent)] text-[var(--accent)] font-semibold'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Privacy & Isolation
          </button>
          <button
            onClick={() => setActiveSection('sync')}
            className={`py-3 border-b-2 uppercase tracking-wider transition-colors ${
              activeSection === 'sync'
                ? 'border-[var(--accent)] text-[var(--accent)] font-semibold'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Device Sync
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeSection === 'providers' && (
            <div className="space-y-6">
              {/* Quick Setup Presets Row */}
              <div>
                <div className="flex items-center justify-between pb-2 mb-3 border-b border-[var(--border-subtle)]">
                  <span className="font-mono text-[11px] text-[var(--text-tertiary)] uppercase tracking-wider">
                    FAST CLOUD & LOCAL PRESETS (EASY API KEY & ENDPOINT SETUP)
                  </span>
                  <button
                    onClick={openCustomProvider}
                    className="flex items-center gap-1 px-2.5 py-1 bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] rounded-md text-[11px] font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Custom Endpoint
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Object.values(PROVIDER_PRESETS).map((preset) => {
                    const match = providers.find((p) => p.id === preset.id)
                    const isConfigured = preset.isLocal ? (models.some((m) => m.providerId === preset.id && m.available)) : match?.hasCredential

                    return (
                      <div
                        key={preset.id}
                        onClick={() => openConfigure(preset.id)}
                        className="p-3 bg-[var(--canvas-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] rounded-md flex items-center justify-between gap-3 cursor-pointer transition-all tactile-surface group"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)] font-serif truncate">
                              {preset.name}
                            </span>
                            <span
                              className={`font-mono text-[8px] uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                                preset.isLocal
                                  ? 'text-[var(--color-local)] border-[var(--color-local)]/30 bg-[var(--canvas)]'
                                  : 'text-[var(--color-cloud)] border-[var(--color-cloud)]/30 bg-[var(--canvas)]'
                              }`}
                            >
                              {preset.isLocal ? 'LOCAL' : 'CLOUD'}
                            </span>
                          </div>
                          <div className="text-[10px] text-[var(--text-tertiary)] font-mono truncate mt-0.5">
                            {match?.endpoint || preset.defaultEndpoint}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isConfigured ? (
                            <span className="flex items-center gap-1 font-mono text-[10px] text-[var(--color-success)] bg-emerald-950/20 border border-[var(--color-success)]/40 px-2 py-0.5 rounded-md">
                              <Check className="w-3 h-3" /> Ready
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 font-mono text-[10px] text-[var(--accent)] group-hover:underline px-1 py-0.5">
                              {preset.isLocal ? 'Connect' : '+ Add Key'}
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Active Inference Runtimes List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                  <span className="font-mono text-[11px] text-[var(--text-tertiary)] uppercase tracking-wider">
                    CONFIGURED RUNTIMES & GATEWAYS
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => detectLocalModels()}
                      disabled={isDetecting}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] rounded-lg text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isDetecting ? 'animate-spin text-[var(--color-local)]' : ''}`} />
                      Scan Local Engines
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {providers.map((p) => {
                    const testRes = testResults[p.id]
                    const isTesting = testingId === p.id
                    const preset = PROVIDER_PRESETS[p.id] || PROVIDER_PRESETS[p.type]

                    return (
                      <div
                        key={p.id}
                        className="p-4 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-md flex flex-col justify-between gap-3 tactile-surface"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-[var(--text-primary)] font-serif">
                                {p.name}
                              </span>
                              <span
                                className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                                  p.isLocal
                                    ? 'bg-[var(--canvas)] text-[var(--color-local)] border-[var(--color-local)]/40'
                                    : 'bg-[var(--canvas)] text-[var(--color-cloud)] border-[var(--color-cloud)]/40'
                                }`}
                              >
                                {p.isLocal ? 'LOCAL RUNTIME' : 'CLOUD API'}
                              </span>

                              {!p.isLocal && (
                                <span
                                  className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                                    p.hasCredential
                                      ? 'text-[var(--color-success)] border-[var(--color-success)]/40 bg-emerald-950/20'
                                      : 'text-[var(--text-tertiary)] border-[var(--border-subtle)] bg-[var(--surface)]'
                                  }`}
                                >
                                  {p.hasCredential ? '● KEY CONFIGURED' : '○ NO KEY'}
                                </span>
                              )}
                            </div>

                            <div className="text-xs text-[var(--text-tertiary)] font-mono mt-1 flex items-center gap-2">
                              <span>Endpoint:</span>
                              <code className="text-[var(--text-secondary)] font-mono px-1.5 py-0.5 bg-[var(--surface)] rounded border border-[var(--border-subtle)]">
                                {p.endpoint || preset?.defaultEndpoint || 'Standard API default'}
                              </code>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => openConfigure(p.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
                              title="Configure endpoint and API key"
                            >
                              <Key className="w-3 h-3 text-[var(--text-secondary)]" />
                              Configure
                            </button>
                            <button
                              onClick={() => handleTest(p.id)}
                              disabled={isTesting}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
                            >
                              {isTesting ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Server className="w-3 h-3 text-[var(--text-secondary)]" />
                              )}
                              Ping
                            </button>
                          </div>
                        </div>

                        {testRes && (
                          <div
                            className={`p-2.5 rounded-lg text-xs font-mono flex items-center gap-2 border ${
                              testRes.success
                                ? 'bg-emerald-950/20 border-[var(--color-success)] text-[var(--color-success)]'
                                : 'bg-red-950/20 border-[var(--color-danger)] text-[var(--color-danger)]'
                            }`}
                          >
                            {testRes.success ? (
                              <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>{testRes.message}</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {activeSection === 'models' && (
            <div className="space-y-3">
              <div className="font-mono text-[11px] text-[var(--text-tertiary)] uppercase tracking-wider mb-2">
                VERIFIED MODEL CATALOG WITH COMPUTATIONAL CAPABILITIES ({models.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {models.map((m) => (
                  <div
                    key={m.id}
                    className="p-4 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-md space-y-2 tactile-surface"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate max-w-[200px]">
                        {m.displayName}
                      </span>
                      <span
                        className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                          m.source === 'local'
                            ? 'text-[var(--color-local)] border-[var(--color-local)]/40 bg-[var(--surface)]'
                            : 'text-[var(--color-cloud)] border-[var(--color-cloud)]/40 bg-[var(--surface)]'
                        }`}
                      >
                        {m.source}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 pt-1 font-mono text-[9px] uppercase tracking-wider">
                      {m.capabilities.chat && (
                        <span className="px-2 py-0.5 bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] rounded-md">
                          Chat
                        </span>
                      )}
                      {m.capabilities.streaming && (
                        <span className="px-2 py-0.5 bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] rounded-md">
                          Stream
                        </span>
                      )}
                      {m.capabilities.vision && (
                        <span className="px-2 py-0.5 bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] rounded-md">
                          Vision
                        </span>
                      )}
                      {m.capabilities.embeddings && (
                        <span className="px-2 py-0.5 bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] rounded-md">
                          Embed
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'privacy' && (
            <div className="p-6 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-md space-y-4 tactile-surface">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-serif text-base font-semibold text-[var(--text-primary)] flex items-center gap-2">
                    {privacyMode ? (
                      <ShieldCheck className="w-4 h-4 text-[var(--color-success)]" />
                    ) : (
                      <ShieldAlert className="w-4 h-4 text-[var(--text-tertiary)]" />
                    )}
                    Strict Local-Only Isolation Mode
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed font-sans max-w-xl">
                    When engaged, Learn&Test terminates all external outbound channels. Only local on-device runtimes (Ollama, LM Studio, local vLLM) are accessible. Cloud models and cloud fallback are strictly prohibited.
                  </p>
                </div>

                <button
                  onClick={() => setPrivacyMode(!privacyMode)}
                  className={`px-4 py-2 rounded-lg text-xs font-mono uppercase tracking-wider font-semibold transition-all cursor-pointer border tactile-btn ${
                    privacyMode
                      ? 'bg-[var(--color-success)] text-white border-transparent'
                      : 'bg-[var(--surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {privacyMode ? 'ENFORCED' : 'OFF'}
                </button>
              </div>

              <div className="p-3.5 bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg text-xs font-mono text-[var(--text-secondary)] space-y-1.5">
                <div className="text-[var(--text-primary)] uppercase tracking-wider font-semibold">
                  SECURITY INVARIANTS:
                </div>
                <div>• Persistent storage remains completely local within SQLite on disk.</div>
                <div>• Provider API tokens are protected inside the OS credential keyring.</div>
                <div>• Imported course material is partitioned with injection-defense boundaries.</div>
              </div>
            </div>
          )}
          {activeSection === 'sync' && <DeviceSyncPanel />}
        </div>
      </div>

      {/* Unified Provider & Key Configuration Dialog */}
      {configState && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-6 tactile-dialog space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-base font-semibold text-[var(--text-primary)]">
                    Configure {configState.name}
                  </h3>
                  <span
                    className={`font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                      configState.isLocal
                        ? 'bg-[var(--canvas)] text-[var(--color-local)] border-[var(--color-local)]/40'
                        : 'bg-[var(--canvas)] text-[var(--color-cloud)] border-[var(--color-cloud)]/40'
                    }`}
                  >
                    {configState.isLocal ? 'LOCAL RUNTIME' : 'CLOUD API'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1 font-sans">
                  {configState.isLocal
                    ? 'Configure local daemon endpoint port and routing.'
                    : 'Tokens are encrypted via operating system keychain storage and never committed in plaintext.'}
                </p>
              </div>
              <button
                onClick={() => setConfigState(null)}
                className="p-1 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAndTest} className="space-y-4 font-sans">
              {/* Endpoint configuration */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)]">
                    Base URL / Endpoint
                  </label>
                  {configState.defaultEndpoint && configState.endpoint !== configState.defaultEndpoint && (
                    <button
                      type="button"
                      onClick={() => setConfigState((prev) => prev ? { ...prev, endpoint: prev.defaultEndpoint } : null)}
                      className="flex items-center gap-1 text-[10px] font-mono text-[var(--accent)] hover:underline"
                    >
                      <RotateCcw className="w-2.5 h-2.5" /> Reset to Default
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={configState.endpoint}
                  onChange={(e) => setConfigState({ ...configState, endpoint: e.target.value })}
                  placeholder={configState.defaultEndpoint || 'https://api.example.com/v1'}
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent)]"
                  required
                />
                {configState.defaultEndpoint && (
                  <div className="text-[10px] font-mono text-[var(--text-tertiary)] mt-1">
                    Official Default: <code>{configState.defaultEndpoint}</code>
                  </div>
                )}
              </div>

              {/* API Key Configuration (for non-local providers) */}
              {!configState.isLocal && (
                <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                      Secret API Key
                    </label>
                    <div className="relative flex items-center">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={configState.apiKey}
                        onChange={(e) => setConfigState({ ...configState, apiKey: e.target.value })}
                        placeholder={configState.keyPlaceholder}
                        className="w-full pl-3 pr-10 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--accent)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2 p-1.5 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between text-[10px]">
                      <span className="text-[var(--text-secondary)] font-sans">
                        {configState.keyHint}
                      </span>
                    </div>

                    {configState.hasCredential && (
                      <div className="mt-1.5 p-2 bg-emerald-950/20 border border-[var(--color-success)]/40 rounded text-[11px] font-mono text-[var(--color-success)] flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Key is already stored in OS Keychain. Leave blank to keep existing key.</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                      Key Label
                    </label>
                    <input
                      type="text"
                      value={configState.keyName}
                      onChange={(e) => setConfigState({ ...configState, keyName: e.target.value })}
                      placeholder="e.g. Personal Key, Team Key"
                      className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
              )}

              {/* Live Test Status Result Banner */}
              {configTestResult && (
                <div
                  className={`p-3 rounded-lg text-xs font-mono flex items-center gap-2 border ${
                    configTestResult.success
                      ? 'bg-emerald-950/20 border-[var(--color-success)] text-[var(--color-success)]'
                      : 'bg-red-950/20 border-[var(--color-danger)] text-[var(--color-danger)]'
                  }`}
                >
                  {configTestResult.success ? (
                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{configTestResult.message}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setConfigState(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={isSavingAndTesting}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white tactile-btn cursor-pointer disabled:opacity-50"
                >
                  {isSavingAndTesting ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Testing Connection...
                    </>
                  ) : (
                    <>
                      <Server className="w-3 h-3" />
                      Save & Test
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
