import React, { useState } from 'react'
import { Header } from './Header'
import { Sidebar, NavTab } from './Sidebar'
import { ChatView } from '../features/chat/ChatView'
import { SourceManager } from '../features/sources/SourceManager'
import { TestView } from '../features/tests/TestView'
import { FlashcardView } from '../features/flashcards/FlashcardView'
import { NotesView } from '../features/notes/NotesView'
import { WorkspaceModal } from '../features/workspaces/WorkspaceModal'
import { SettingsModal } from '../features/settings/SettingsModal'

export const AppShell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<NavTab>('chat')
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = useState(false)
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false)

  return (
    <div className="flex h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden select-none">
      {/* Primary Sidebar */}
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          onOpenWorkspaces={() => setIsWorkspaceModalOpen(true)}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
        />

        <main className="flex-1 overflow-hidden relative bg-slate-900/20">
          {activeTab === 'chat' && <ChatView />}
          {activeTab === 'sources' && <SourceManager />}
          {activeTab === 'tests' && <TestView />}
          {activeTab === 'flashcards' && <FlashcardView />}
          {activeTab === 'notes' && <NotesView />}
        </main>
      </div>

      {/* Modals */}
      {isWorkspaceModalOpen && (
        <WorkspaceModal onClose={() => setIsWorkspaceModalOpen(false)} />
      )}
      {isSettingsModalOpen && (
        <SettingsModal onClose={() => setIsSettingsModalOpen(false)} />
      )}
    </div>
  )
}
