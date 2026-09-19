import React, { useEffect, useState } from 'react'
import { AppShell } from './components/layout/AppShell'
import { useWorkspaceStore } from './stores/workspaceStore'
import { useModelStore } from './stores/modelStore'
import { Loader2 } from 'lucide-react'

export const App: React.FC = () => {
  const { loadWorkspaces, createWorkspace } = useWorkspaceStore()
  const { loadData } = useModelStore()
  const [isInitializing, setIsInitializing] = useState(true)

  useEffect(() => {
    const initApp = async () => {
      try {
        await Promise.all([loadWorkspaces(), loadData()])

        // If no workspace exists yet, create an initial default workspace
        const currentList = useWorkspaceStore.getState().workspaces
        if (currentList.length === 0) {
          const defaultWorkspace = await createWorkspace({
            name: 'Computer Science & AI',
            description: 'Foundational learning workspace for algorithms, AI systems, and architecture.',
            color: '#3b82f6'
          })

          // Create an initial sample note in this workspace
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
            })
          }
        }
      } catch (err) {
        console.error('Failed to initialize application:', err)
      } finally {
        setIsInitializing(false)
      }
    }

    initApp()
  }, [])

  if (isInitializing) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3 select-none">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
        <span className="text-sm font-medium tracking-wide">Starting Learn&Test...</span>
      </div>
    )
  }

  return <AppShell />
}

export default App
