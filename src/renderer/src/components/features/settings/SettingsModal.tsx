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
  X
} from 'lucide-react'
import { useModelStore } from '../../../stores/modelStore'
import type { ProviderType } from '@shared/types/provider'

interface SettingsModalProps {
  onClose: () => void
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

  const [activeSection, setActiveSection] = useState<'providers' | 'models' | 'privacy'>('providers')
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({})
  const [testingId, setTestingId] = useState<string | null>(null)

  // Add Credential modal
  const [credProviderId, setCredProviderId] = useState<string | null>(null)
  const [keyName, setKeyName] = useState('Personal Key')
  const [apiKey, setApiKey] = useState('')

  // Custom Provider modal
  const [isCustomOpen, setIsCustomOpen] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customEndpoint, setCustomEndpoint] = useState('')

  useEffect(() => {
    loadData()
  }, [])

  const handleTest = async (providerId: string) => {
    setTestingId(providerId)
    const res = await testConnection(providerId)
    setTestResults((prev) => ({ ...prev, [providerId]: res }))
    setTestingId(null)
  }

  const handleSaveCredential = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!credProviderId || !apiKey.trim()) return

    await saveCredential({
      providerId: credProviderId,
      name: keyName.trim() || 'Default Key',
      apiKey: apiKey.trim(),
      isDefault: true
    })
    setCredProviderId(null)
    setApiKey('')
  }

  const handleSaveCustom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customName.trim() || !customEndpoint.trim()) return

    await configureProvider({
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      type: 'custom' as ProviderType,
      endpoint: customEndpoint.trim(),
      enabled: true
    })
    setIsCustomOpen(false)
    setCustomName('')
    setCustomEndpoint('')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-blue-400" />
            <h2 className="text-base font-bold text-slate-100">
              AI Providers & Model Control Center
            </h2>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation tabs */}
        <div className="flex items-center gap-4 px-6 border-b border-slate-800 bg-slate-900/50 text-xs">
          <button
            onClick={() => setActiveSection('providers')}
            className={`py-3 border-b-2 font-medium transition-colors ${
              activeSection === 'providers'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Connected Providers
          </button>
          <button
            onClick={() => setActiveSection('models')}
            className={`py-3 border-b-2 font-medium transition-colors ${
              activeSection === 'models'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Registered Models ({models.length})
          </button>
          <button
            onClick={() => setActiveSection('privacy')}
            className={`py-3 border-b-2 font-medium transition-colors ${
              activeSection === 'privacy'
                ? 'border-blue-500 text-blue-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Privacy & Local-Only Mode
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeSection === 'providers' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs text-slate-400">
                  Manage local runtimes and cloud API integrations.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={detectLocalModels}
                    disabled={isDetecting}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-xs font-medium text-slate-200"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isDetecting ? 'animate-spin' : ''}`} />
                    Scan Local Runtimes
                  </button>
                  <button
                    onClick={() => setIsCustomOpen(true)}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-medium text-white shadow"
                  >
                    + Custom Endpoint
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {providers.map((p) => {
                  const testRes = testResults[p.id]
                  const isTesting = testingId === p.id
                  return (
                    <div
                      key={p.id}
                      className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-slate-100">{p.name}</span>
                            <span
                              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                                p.isLocal
                                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/50'
                                  : 'bg-blue-950 text-blue-400 border border-blue-800/50'
                              }`}
                            >
                              {p.isLocal ? 'Local Runtime' : 'Cloud API'}
                            </span>
                          </div>
                          {p.endpoint && (
                            <div className="text-xs text-slate-500 font-mono mt-1">
                              {p.endpoint}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {!p.isLocal && (
                            <button
                              onClick={() => setCredProviderId(p.id)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300"
                            >
                              <Key className="w-3.5 h-3.5 text-amber-400" />
                              Configure Key
                            </button>
                          )}
                          <button
                            onClick={() => handleTest(p.id)}
                            disabled={isTesting}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-300"
                          >
                            {isTesting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            Test
                          </button>
                        </div>
                      </div>

                      {testRes && (
                        <div
                          className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                            testRes.success
                              ? 'bg-emerald-950/50 border border-emerald-800/60 text-emerald-300'
                              : 'bg-red-950/50 border border-red-800/60 text-red-300'
                          }`}
                        >
                          {testRes.success ? (
                            <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                          ) : (
                            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                          )}
                          <span>{testRes.message}</span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {activeSection === 'models' && (
            <div className="space-y-3">
              <div className="text-xs text-slate-400 mb-2">
                Available models with capability tracking. Active model can be switched per workspace.
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {models.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200">{m.displayName}</span>
                      <span
                        className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                          m.source === 'local'
                            ? 'bg-emerald-950 text-emerald-400'
                            : 'bg-blue-950 text-blue-400'
                        }`}
                      >
                        {m.source}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 pt-1">
                      {m.capabilities.chat && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded">
                          Chat
                        </span>
                      )}
                      {m.capabilities.streaming && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded">
                          Streaming
                        </span>
                      )}
                      {m.capabilities.vision && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-purple-950 text-purple-300 rounded">
                          Vision
                        </span>
                      )}
                      {m.capabilities.embeddings && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-slate-800 text-slate-400 rounded">
                          Embeddings
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'privacy' && (
            <div className="p-5 bg-slate-950/80 border border-slate-800 rounded-xl space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                    {privacyMode ? (
                      <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <ShieldAlert className="w-5 h-5 text-slate-400" />
                    )}
                    Local-Only Privacy Mode
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    When enabled, Learn&Test strictly disables all external cloud API transmissions.
                    Only local runtimes (Ollama, LM Studio) are permitted. Cloud fallback is completely disabled.
                  </p>
                </div>

                <button
                  onClick={() => setPrivacyMode(!privacyMode)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    privacyMode
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                  }`}
                >
                  {privacyMode ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-400 space-y-1">
                <div className="font-semibold text-slate-300">Security Invariant:</div>
                <div>• All database storage stays strictly local in SQLite.</div>
                <div>• API keys are encrypted via OS Credential Storage (never stored in plaintext).</div>
                <div>• Retrieved document chunks are isolated with anti-prompt-injection boundaries.</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Configure Key Dialog */}
      {credProviderId && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-5">
            <h3 className="text-sm font-bold text-slate-100 mb-2">Save Provider Credential</h3>
            <p className="text-xs text-slate-400 mb-4">
              Credentials are encrypted using the operating system secure credential storage.
            </p>

            <form onSubmit={handleSaveCredential} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Credential Label
                </label>
                <input
                  type="text"
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Secret API Key
                </label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 font-mono"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCredProviderId(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow"
                >
                  Encrypt & Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Custom Endpoint Dialog */}
      {isCustomOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-5">
            <h3 className="text-sm font-bold text-slate-100 mb-2">Configure Custom AI Provider</h3>
            <p className="text-xs text-slate-400 mb-4">
              Connect to any OpenAI-compatible server or local proxy.
            </p>

            <form onSubmit={handleSaveCustom} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Provider Name</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Local vLLM, FastChat"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Base URL</label>
                <input
                  type="text"
                  value={customEndpoint}
                  onChange={(e) => setCustomEndpoint(e.target.value)}
                  placeholder="http://127.0.0.1:8000/v1"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 font-mono"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCustomOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow"
                >
                  Add Provider
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
