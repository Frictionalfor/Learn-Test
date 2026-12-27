import React, { useEffect, useState } from 'react'
import { AppShell } from './layout/AppShell'
import { useWorkspaceStore } from './core/workspaceStore'
import { useModelStore } from './core/modelStore'
import { useThemeStore } from './core/themeStore'
import { Loader2, CheckCircle2, X } from 'lucide-react'
import { ToastContainer } from './common/ToastContainer'
import { UpdateModal } from './common/UpdateModal'
import type { AppUpdateInfo } from '@shared/types/update'

export const App: React.FC = () => {
  const { loadWorkspaces, createWorkspace } = useWorkspaceStore()
  const { loadData, detectLocalModels, autoDetectedNotice, dismissNotice } = useModelStore()
  const { initTheme } = useThemeStore()
  const [isInitializing, setIsInitializing] = useState(true)
  const [availableUpdate, setAvailableUpdate] = useState<AppUpdateInfo | null>(null)

  useEffect(() => {
    // 1. Auto-detect and synchronize present system UI theme (dark/light)
    initTheme()

    // Safety timeout: ensure loading screen is never stuck
    const safetyTimeout = setTimeout(() => {
      setIsInitializing(false)
    }, 600)

    const initApp = async () => {
      try {
        if (window.learnTest?.workspace) {
          await loadWorkspaces()
          await loadData()

          // 2. Seed default study workspace if empty
          const currentList = useWorkspaceStore.getState().workspaces
          if (currentList.length === 0) {
            const defaultWorkspace = await createWorkspace({
              name: 'Computer Science & AI',
              description: 'Foundational learning workspace for algorithms, AI systems, and architecture.',
              color: '#2563eb'
            })

            if (window.learnTest?.notes?.create) {
              await window.learnTest.notes.create({
                workspaceId: defaultWorkspace.id,
                title: 'Welcome to Learn&Test',
                content: `# Welcome to Learn&Test

Learn&Test is your local-first AI study companion.

## Key Features:
- **AI Chat & RAG Grounding**: Ask questions grounded directly in your uploaded PDF, text, and markdown files.
- **Verifiable Citations**: Every claim made by the AI references exact page numbers and document passages.
- **Assessment & Exam Mode**: Generate timed multiple-choice quizzes with detailed grading and explanations.
- **Spaced Repetition Flashcards**: Memorize core terms and formulas with active recall review.
- **Local-Only Privacy Mode**: One-click toggle that prevents any external network calls and guarantees complete local processing using Ollama or LM Studio.
`
              }).catch(() => {})
            }
          }
        }
      } catch (err) {
        console.error('Failed to initialize application:', err)
      } finally {
        setIsInitializing(false)
        clearTimeout(safetyTimeout)
      }

      // 3. Asynchronously detect local models (e.g. Ollama / LM Studio) in the background without blocking the UI
      if (typeof window !== 'undefined' && Boolean(window.learnTest)) {
        detectLocalModels().catch(() => {})
        window.learnTest.system
          .checkForUpdates(false)
          .then((info) => {
            if (info?.updateAvailable && !info.dismissed) {
              setAvailableUpdate(info)
            }
          })
          .catch(() => {})
      }
    }

    initApp()

    // 4. Auto-detect Ollama in background whenever app regains window focus
    const handleFocus = () => {
      if (typeof window !== 'undefined' && Boolean(window.learnTest)) {
        detectLocalModels().catch(() => {})
      }
    }
    window.addEventListener('focus', handleFocus)

    return () => {
      clearTimeout(safetyTimeout)
      window.removeEventListener('focus', handleFocus)
    }
  }, [])

  // Auto-dismiss notification after 5 seconds
  useEffect(() => {
    if (autoDetectedNotice) {
      const t = setTimeout(() => {
        dismissNotice()
      }, 5000)
      return () => clearTimeout(t)
    }
    return undefined
  }, [autoDetectedNotice])

  if (isInitializing) {
    return (
      <div className="h-screen w-screen bg-[var(--canvas)] flex flex-col items-center justify-center text-[var(--text-tertiary)] gap-3 select-none">
        <Loader2 className="w-7 h-7 animate-spin text-[var(--accent)]" />
        <span className="font-mono text-xs uppercase tracking-widest text-[var(--text-secondary)]">
          INITIALIZING WORKSTATION...
        </span>
      </div>
    )
  }

  return (
    <>
      <AppShell />

      {/* Non-intrusive tactile notification when Ollama local models are detected */}
      {autoDetectedNotice && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 px-3.5 py-2.5 bg-[var(--surface-raised)] border border-[var(--color-local)]/50 rounded-lg shadow-xl text-xs font-mono text-[var(--text-primary)] transition-all animate-in fade-in slide-in-from-bottom-2">
          <div className="w-2 h-2 rounded-full bg-[var(--color-local)] animate-pulse" />
          <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-local)] shrink-0" />
          <span className="text-[11px] font-medium">{autoDetectedNotice}</span>
          <button
            onClick={dismissNotice}
            className="ml-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)] p-0.5 rounded cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Toast Notification Container */}
      <ToastContainer />
      {availableUpdate && (
        <UpdateModal
          update={availableUpdate}
          onDownload={() => {
            window.learnTest.system.openReleaseUrl(availableUpdate.releaseUrl).catch(() => {})
            window.learnTest.system.dismissUpdate(availableUpdate.latestVersion).catch(() => {})
            setAvailableUpdate(null)
          }}
          onLater={() => {
            window.learnTest.system.dismissUpdate(availableUpdate.latestVersion).catch(() => {})
            setAvailableUpdate(null)
          }}
        />
      )}
    </>
  )
}

export default App
