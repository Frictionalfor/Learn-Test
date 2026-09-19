import React from 'react'
import {
  ShieldCheck,
  ShieldAlert,
  Cpu,
  Folder,
  Layers,
  FileText,
  Sparkles,
  Settings
} from 'lucide-react'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { useModelStore } from '../../stores/modelStore'

interface HeaderProps {
  onOpenSettings: () => void
  onOpenWorkspaces: () => void
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSettings,
  onOpenWorkspaces
}) => {
  const { activeWorkspace, stats } = useWorkspaceStore()
  const { models, activeModelId, privacyMode, setPrivacyMode } = useModelStore()

  const activeModel = models.find((m) => m.id === activeModelId)

  return (
    <header className="h-14 border-b border-slate-800 bg-slate-900/60 backdrop-blur px-4 flex items-center justify-between shrink-0 select-none">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenWorkspaces}
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 transition-colors text-sm font-medium text-slate-200"
          title="Switch or manage workspaces"
        >
          <Folder className="w-4 h-4 text-blue-400" />
          <span className="max-w-[160px] truncate">
            {activeWorkspace ? activeWorkspace.name : 'Select Workspace'}
          </span>
        </button>

        {stats && (
          <div className="hidden md:flex items-center gap-3 text-xs text-slate-400 pl-2 border-l border-slate-800">
            <span className="flex items-center gap-1" title="Indexed sources">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              {stats.sourceCount} sources
            </span>
            <span className="flex items-center gap-1" title="Saved tests">
              <Sparkles className="w-3.5 h-3.5 text-slate-500" />
              {stats.testCount} tests
            </span>
            <span className="flex items-center gap-1" title="Flashcards">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              {stats.flashcardCount} cards
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        {/* Local-Only Privacy Mode Toggle */}
        <button
          onClick={() => setPrivacyMode(!privacyMode)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${
            privacyMode
              ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
              : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-300'
          }`}
          title={
            privacyMode
              ? 'Privacy Mode Active: Cloud models and external transmissions disabled'
              : 'Standard Mode: Cloud & local models available'
          }
        >
          {privacyMode ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Local-Only Active</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-3.5 h-3.5 text-slate-400" />
              <span>Standard Mode</span>
            </>
          )}
        </button>

        {/* Active Model Indicator */}
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60 text-xs text-slate-300">
          <Cpu className="w-3.5 h-3.5 text-indigo-400" />
          <span className="max-w-[130px] truncate">
            {activeModel ? activeModel.displayName : 'No Model Configured'}
          </span>
          {activeModel && (
            <span
              className={`px-1 py-0.2 rounded text-[10px] uppercase font-semibold ${
                activeModel.source === 'local'
                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/50'
                  : 'bg-blue-950 text-blue-400 border border-blue-800/50'
              }`}
            >
              {activeModel.source}
            </span>
          )}
        </div>

        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-colors"
          title="Provider & Model Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  )
}
