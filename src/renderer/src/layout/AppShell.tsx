import React, { useState, useEffect } from 'react'
import { Header } from './Header'
import { Sidebar, NavTab } from './Sidebar'
import { ChatView } from '../features/chat/components/ChatView'
import { SourceManager } from '../features/sources/components/SourceManager'
import { TestView } from '../features/tests/components/TestView'
import { FlashcardView } from '../features/flashcards/components/FlashcardView'
import { LearningToolsView } from '../features/learning/components/LearningToolsView'
import { AnalyticsView } from '../features/analytics/components/AnalyticsView'
import { NotesView } from '../features/notes/components/NotesView'
import { CommandPalette } from '../common/CommandPalette'
import { WorkspaceModal } from '../features/workspaces/components/WorkspaceModal'
import { SettingsModal } from '../features/settings/components/SettingsModal'

export const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('sources')
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false)
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)

  // Global Keyboard shortcuts: Ctrl+K / Cmd+K for Command Palette, Ctrl+1..7 for Tabs
  useEffect(() => {
    const tabs: NavTab[] = [
      'sources',
      'notes',
      'learning',
      'tests',
      'flashcards',
      'chat',
      'analytics'
    ]

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsCommandPaletteOpen((prev) => !prev)
      } else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey) {
        const num = parseInt(e.key, 10)
        if (num >= 1 && num <= tabs.length) {
          e.preventDefault()
          setActiveTab(tabs[num - 1])
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <div className="flex h-screen w-screen bg-[var(--canvas)] text-[var(--text-primary)] app-noise-texture overflow-hidden select-none">
      {/* Primary Sidebar */}
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Main Working Plane */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[var(--canvas)]">
        <Header
          onOpenWorkspaces={() => setIsWorkspaceModalOpen(true)}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        />

        <main className="flex-1 overflow-hidden relative">
          {activeTab === 'sources' && <SourceManager />}
          {activeTab === 'notes' && <NotesView />}
          {activeTab === 'learning' && <LearningToolsView />}
          {activeTab === 'tests' && <TestView />}
          {activeTab === 'flashcards' && <FlashcardView />}
          {activeTab === 'chat' && <ChatView />}
          {activeTab === 'analytics' && <AnalyticsView />}
        </main>
      </div>

      {/* Modals & Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigateTab={(tab) => {
          setActiveTab(tab)
          setIsCommandPaletteOpen(false)
        }}
      />

      {isWorkspaceModalOpen && (
        <WorkspaceModal onClose={() => setIsWorkspaceModalOpen(false)} />
      )}
      {isSettingsModalOpen && (
        <SettingsModal onClose={() => setIsSettingsModalOpen(false)} />
      )}
    </div>
  )
}
