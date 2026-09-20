import React from 'react'
import {
  MessageSquare,
  FileText,
  CheckSquare,
  Layers,
  BarChart3,
  BookOpen,
  Library,
  Compass
} from 'lucide-react'
import { useModelStore } from '../core/modelStore'

export type NavTab =
  | 'sources'
  | 'notes'
  | 'learning'
  | 'tests'
  | 'flashcards'
  | 'chat'
  | 'analytics'

interface SidebarProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
}

interface NavSection {
  title: string
  items: {
    id: NavTab
    label: string
    shortcut: string
    icon: React.ComponentType<{ className?: string }>
  }[]
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab }) => {
  const { models, activeModelId, privacyMode } = useModelStore()
  const activeModel = models.find((m) => m.id === activeModelId)
  const isLocal = activeModel?.source === 'local' || privacyMode

  const sections: NavSection[] = [
    {
      title: 'WORKSPACE',
      items: [
        {
          id: 'sources',
          label: 'Primary Sources',
          shortcut: '⌘1',
          icon: FileText
        },
        {
          id: 'notes',
          label: 'Study Notes',
          shortcut: '⌘2',
          icon: BookOpen
        },
        {
          id: 'learning',
          label: 'Synthesis & Outline',
          shortcut: '⌘3',
          icon: Compass
        }
      ]
    },
    {
      title: 'ASSESSMENTS',
      items: [
        {
          id: 'tests',
          label: 'Examination Desk',
          shortcut: '⌘4',
          icon: CheckSquare
        },
        {
          id: 'flashcards',
          label: 'Active Recall Cards',
          shortcut: '⌘5',
          icon: Layers
        }
      ]
    },
    {
      title: 'INQUIRY & METRICS',
      items: [
        {
          id: 'chat',
          label: 'Inquiry & Citations',
          shortcut: '⌘6',
          icon: MessageSquare
        },
        {
          id: 'analytics',
          label: 'Performance Ledger',
          shortcut: '⌘7',
          icon: BarChart3
        }
      ]
    }
  ]

  return (
    <aside className="w-64 border-r border-[var(--border-subtle)] bg-[var(--canvas-subtle)] flex flex-col justify-between select-none shrink-0">
      <div className="p-3.5">
        {/* Dignified Masthead */}
        <div className="flex items-center gap-2.5 px-2.5 py-3 mb-3 border-b border-[var(--border-subtle)]">
          <div className="w-9 h-9 rounded-md bg-[var(--surface-raised)] border border-[var(--border-default)] flex items-center justify-center text-[var(--accent)] shadow-xs tactile-surface">
            <Library className="w-4 h-4 stroke-[1.75]" />
          </div>
          <div>
            <h1 className="text-[13px] font-bold tracking-tight text-[var(--text-primary)] font-serif leading-none">
              Learn &amp; Test
            </h1>
            <p className="text-[9px] text-[var(--text-tertiary)] font-mono tracking-widest uppercase mt-1">
              DESKTOP WORKSPACE
            </p>
          </div>
        </div>

        {/* Structured Navigation Sections */}
        <nav className="space-y-4 pt-1">
          {sections.map((section) => (
            <div key={section.title} className="space-y-1">
              <div className="px-2.5 py-1 text-[9px] font-mono font-semibold tracking-widest text-[var(--text-tertiary)] uppercase">
                {section.title}
              </div>

              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon
                  const isActive = activeTab === item.id

                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectTab(item.id)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-left transition-all relative tactile-btn cursor-pointer ${
                        isActive
                          ? 'bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {isActive && (
                          <div className="absolute left-1.5 top-2.5 bottom-2.5 w-1 bg-[var(--accent)] rounded-full" />
                        )}
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-[var(--accent)] ml-1' : 'text-[var(--text-tertiary)]'
                          }`}
                        />
                        <span className="text-xs leading-tight truncate font-sans">{item.label}</span>
                      </div>
                      <kbd className="opacity-40 group-hover:opacity-100 font-mono text-[9px] px-1.5 py-0.2 rounded bg-[var(--surface-raised)] border border-[var(--border-subtle)] text-[var(--text-tertiary)]">
                        {item.shortcut}
                      </kbd>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Tactile Hardware Status Footer */}
      <div className="px-4 py-3 border-t border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-tertiary)] flex items-center justify-between bg-[var(--surface)]/50">
        <span className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              isLocal ? 'bg-[var(--color-local)] animate-pulse' : 'bg-[var(--color-cloud)]'
            }`}
          />
          <span className="font-semibold text-[var(--text-secondary)] uppercase truncate max-w-[140px]">
            {activeModel?.displayName || 'No model'}
          </span>
        </span>
        <span className="tracking-tight text-[var(--text-tertiary)] text-[9px]">v1.0.0</span>
      </div>
    </aside>
  )
}
