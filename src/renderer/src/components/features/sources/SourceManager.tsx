import React, { useEffect, useState } from 'react'
import {
  FileText,
  Upload,
  Plus,
  Trash2,
  CheckCircle,
  Clock,
  AlertCircle,
  Loader2,
  FileCode,
  Layers,
  CheckSquare,
  Square
} from 'lucide-react'
import { useWorkspaceStore } from '../../../stores/workspaceStore'
import { useSourceStore } from '../../../stores/sourceStore'
import type { SourceType } from '@shared/types/source'

export const SourceManager: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const {
    sources,
    selectedSourceIds,
    isLoading,
    isImporting,
    error,
    loadSources,
    toggleSourceSelection,
    selectAllSources,
    clearSourceSelection,
    selectAndImportFile,
    importRawContent,
    deleteSource
  } = useSourceStore()

  const [isPasting, setIsPasting] = useState(false)
  const [pasteName, setPasteName] = useState('')
  const [pasteContent, setPasteContent] = useState('')
  const [pasteType, setPasteType] = useState<SourceType>('txt')

  useEffect(() => {
    if (activeWorkspace) {
      loadSources(activeWorkspace.id)
    }
  }, [activeWorkspace])

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeWorkspace || !pasteName.trim() || !pasteContent.trim()) return

    await importRawContent(
      activeWorkspace.id,
      pasteName.trim(),
      pasteContent.trim(),
      pasteType
    )
    setIsPasting(false)
    setPasteName('')
    setPasteContent('')
  }

  const renderStatus = (status: string, errorMsg?: string | null) => {
    switch (status) {
      case 'ready':
        return (
          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-950/60 border border-emerald-800/50 px-2 py-0.5 rounded-full">
            <CheckCircle className="w-3 h-3" /> Ready
          </span>
        )
      case 'parsing':
      case 'chunking':
      case 'indexing':
      case 'queued':
        return (
          <span className="flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-950/60 border border-amber-800/50 px-2 py-0.5 rounded-full">
            <Loader2 className="w-3 h-3 animate-spin" /> {status}
          </span>
        )
      case 'failed':
        return (
          <span
            className="flex items-center gap-1 text-[11px] font-medium text-red-400 bg-red-950/60 border border-red-800/50 px-2 py-0.5 rounded-full"
            title={errorMsg || 'Processing failed'}
          >
            <AlertCircle className="w-3 h-3" /> Failed
          </span>
        )
      default:
        return (
          <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
            <Clock className="w-3 h-3" /> {status}
          </span>
        )
    }
  }

  return (
    <div className="h-full flex flex-col p-6 overflow-y-auto">
      {/* Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" />
            Workspace Knowledge Sources
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Import PDFs, Markdown, and notes. The AI will chunk, index, and cite these during chat and exams.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => activeWorkspace && selectAndImportFile(activeWorkspace.id)}
            disabled={!activeWorkspace || isImporting}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white shadow transition-colors"
          >
            {isImporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            Import PDF / Text / MD
          </button>

          <button
            onClick={() => setIsPasting(true)}
            disabled={!activeWorkspace || isImporting}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
          >
            <Plus className="w-4 h-4 text-slate-400" />
            Paste Text
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Source Selection bar */}
      {sources.length > 0 && (
        <div className="flex items-center justify-between mt-4 py-2 px-3 bg-slate-900/60 border border-slate-800 rounded-lg text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="font-medium">Active RAG Grounding:</span>
            <span>
              {selectedSourceIds.length === 0
                ? 'All workspace sources included'
                : `${selectedSourceIds.length} of ${sources.length} sources selected`}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={selectAllSources}
              className="text-slate-400 hover:text-blue-400 transition-colors"
            >
              Select All
            </button>
            <span className="text-slate-700">|</span>
            <button
              onClick={clearSourceSelection}
              className="text-slate-400 hover:text-slate-200 transition-colors"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Sources List */}
      <div className="mt-4 flex-1">
        {isLoading && sources.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-slate-500 text-sm gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-blue-500" /> Loading sources...
          </div>
        ) : sources.length === 0 ? (
          <div className="h-72 border-2 border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center p-8 text-center bg-slate-900/20">
            <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center mb-3 text-slate-400">
              <Upload className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-200">No sources added yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
              Upload your course PDFs, lecture transcripts, or textbook chapters to ground AI explanations and generate tests.
            </p>
            <button
              onClick={() => activeWorkspace && selectAndImportFile(activeWorkspace.id)}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow transition-colors"
            >
              Select File to Import
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sources.map((source) => {
              const isSelected =
                selectedSourceIds.length === 0 || selectedSourceIds.includes(source.id)
              return (
                <div
                  key={source.id}
                  onClick={() => toggleSourceSelection(source.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'bg-slate-900/80 border-slate-700 hover:border-slate-600'
                      : 'bg-slate-900/30 border-slate-800/80 opacity-60'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        {selectedSourceIds.includes(source.id) ? (
                          <CheckSquare className="w-4 h-4 text-blue-400 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-600 shrink-0" />
                        )}
                        {source.type === 'pdf' ? (
                          <FileText className="w-4 h-4 text-red-400 shrink-0" />
                        ) : source.type === 'markdown' ? (
                          <FileCode className="w-4 h-4 text-sky-400 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        <span className="text-sm font-medium text-slate-200 truncate max-w-[160px]">
                          {source.name}
                        </span>
                      </div>
                      {renderStatus(source.status, source.errorMessage)}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-3">
                      <span className="flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                        {source.chunkCount || 0} chunks
                      </span>
                      {source.fileSize && (
                        <span>{(source.fileSize / 1024).toFixed(1)} KB</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {new Date(source.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        if (activeWorkspace && confirm(`Delete source ${source.name}?`)) {
                          deleteSource(source.id, activeWorkspace.id)
                        }
                      }}
                      className="p-1 text-slate-500 hover:text-red-400 hover:bg-slate-800 rounded transition-colors"
                      title="Delete source"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Paste Raw Text Modal */}
      {isPasting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-5">
            <h3 className="text-base font-semibold text-slate-100 mb-2">
              Paste Text / Markdown Notes
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Add study material, syllabus topics, or notes as a source.
            </p>

            <form onSubmit={handlePasteSubmit} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Document Title
                  </label>
                  <input
                    type="text"
                    value={pasteName}
                    onChange={(e) => setPasteName(e.target.value)}
                    placeholder="e.g. Chapter 1 Notes.txt"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Format
                  </label>
                  <select
                    value={pasteType}
                    onChange={(e) => setPasteType(e.target.value as SourceType)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100"
                  >
                    <option value="txt">Plain Text</option>
                    <option value="markdown">Markdown</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Content
                </label>
                <textarea
                  value={pasteContent}
                  onChange={(e) => setPasteContent(e.target.value)}
                  rows={8}
                  placeholder="Paste lecture text, notes, or article content here..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none font-mono text-xs"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPasting(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow"
                >
                  Import
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
