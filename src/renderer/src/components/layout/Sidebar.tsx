import React from 'react'
import {
  MessageSquare,
  FileText,
  CheckSquare,
  Layers,
  Edit3,
  GraduationCap
} from 'lucide-react'

export type NavTab = 'chat' | 'sources' | 'tests' | 'flashcards' | 'notes'

interface SidebarProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab }) => {
  const tabs = [
    {
      id: 'chat' as NavTab,
      label: 'AI Chat',
      description: 'Source-grounded RAG',
      icon: MessageSquare
    },
    {
      id: 'sources' as NavTab,
      label: 'Sources',
      description: 'PDFs, Notes & Docs',
      icon: FileText
    },
    {
      id: 'tests' as NavTab,
      label: 'Tests & Exams',
      description: 'MCQs & Assessments',
      icon: CheckSquare
    },
    {
      id: 'flashcards' as NavTab,
      label: 'Flashcards',
      description: 'Spaced Repetition',
      icon: Layers
    },
    {
      id: 'notes' as NavTab,
      label: 'Study Notes',
      description: 'Summaries & Concepts',
      icon: Edit3
    }
  ]

  return (
    <aside className="w-64 border-r border-slate-800 bg-slate-900/40 backdrop-blur flex flex-col justify-between p-3 select-none">
      <div>
        {/* Brand / Logo */}
        <div className="flex items-center gap-2.5 px-3 py-3 mb-4">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-blue-500/20 text-white">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-100 tracking-tight leading-tight">
              Learn&Test
            </h1>
            <p className="text-[11px] text-slate-400 font-medium">Desktop AI Workspace</p>
          </div>
        </div>

        {/* Navigation items */}
        <nav className="space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30 font-medium'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-400' : 'text-slate-400'
                  }`}
                />
                <div className="overflow-hidden">
                  <div className="text-sm truncate leading-tight">{tab.label}</div>
                  <div className="text-[11px] text-slate-500 truncate leading-tight mt-0.5">
                    {tab.description}
                  </div>
                </div>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Bottom Version info */}
      <div className="px-3 py-2 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
        <span>v0.1.0 (MVP)</span>
        <span className="text-emerald-500 font-medium">Local-first</span>
      </div>
    </aside>
  )
}
