import React, { useEffect, useState } from 'react'
import {
  Upload,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
  CheckSquare,
  Square,
  BookOpen,
  Search,
  LayoutGrid,
  List as ListIcon,
  FileText,
  FileCode,
  Info,
  RefreshCw,
  X
} from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useSourceStore } from '../store/sourceStore'
import { useToastStore } from '../../../core/toastStore'
import type { Source, SourceType } from '@shared/types/source'

export const SourceManager: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const { addToast } = useToastStore()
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
    reindexSource,
    deleteSource
  } = useSourceStore()

  const [isPasting, setIsPasting] = useState(false)
  const [pasteName, setPasteName] = useState('')
  const [pasteContent, setPasteContent] = useState('')
  const [pasteType, setPasteType] = useState<SourceType>('txt')

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<string>('all')
  const [viewLayout, setViewLayout] = useState<'grid' | 'table'>('grid')
  const [inspectedSource, setInspectedSource] = useState<Source | null>(null)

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
          <span className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--color-local)]">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-local)]" />
            <span>Ready</span>
          </span>
        )
      case 'parsing':
      case 'chunking':
      case 'indexing':
      case 'queued':
        return (
          <span className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--color-warning)]">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span className="capitalize">{status}</span>
          </span>
        )
      case 'failed':
        return (
          <span
            className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--color-danger)]"
            title={errorMsg || 'Processing failed'}
          >
            <AlertCircle className="w-3 h-3" />
            <span>Failed</span>
          </span>
        )
      default:
        return (
          <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
            {status}
          </span>
        )
      }
  }

  const getSourceIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'pdf':
        return <FileText className="w-4 h-4 text-red-500" />
      case 'docx':
        return <FileText className="w-4 h-4 text-blue-500" />
      case 'markdown':
      case 'md':
        return <FileCode className="w-4 h-4 text-emerald-500" />
      default:
        return <FileText className="w-4 h-4 text-[var(--text-secondary)]" />
    }
  }

  // Filter sources
  const filteredSources = sources.filter((s) => {
    const matchesQuery = s.name.toLowerCase().includes(searchQuery.toLowerCase())
    const matchesType =
      filterType === 'all' || s.type.toLowerCase() === filterType.toLowerCase()
    return matchesQuery && matchesType
  })

  // Summary Metrics
  const totalChunks = sources.reduce((acc, s) => acc + (s.chunkCount || 0), 0)
  const totalBytes = sources.reduce((acc, s) => acc + (s.fileSize || 0), 0)
  const totalSizeFormatted = (totalBytes / (1024 * 1024)).toFixed(2)

  return (
    <div className="h-full flex flex-col p-6 md:p-8 overflow-y-auto select-none bg-[var(--canvas)]">
      {/* Editorial Section Header */}
      <div className="flex flex-col md:flex-row md:items-baseline justify-between gap-4 pb-5 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-md bg-[var(--surface-raised)] text-[var(--text-tertiary)] border border-[var(--border-subtle)]">
              RAG ARCHIVE
            </span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] font-serif">
            Sources &amp; Reference Library
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1 font-sans max-w-xl">
            Course texts, PDFs, and manuscripts indexed for retrieval-grounded explanations, citation verification, and test generation.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => activeWorkspace && selectAndImportFile(activeWorkspace.id)}
            disabled={!activeWorkspace || isImporting}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
            title="Import PDF, DOCX, Markdown, or Text files"
          >
            {isImporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>Import Document</span>
          </button>

          <button
            onClick={() => setIsPasting(true)}
            disabled={!activeWorkspace || isImporting}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
            title="Directly paste notes or excerpt text"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            <span>Paste Text</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-3.5 bg-red-950/20 border border-[var(--color-danger)] rounded-md text-xs font-mono text-[var(--color-danger)] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {/* Grounding Scope & Filter Toolbar */}
      {sources.length > 0 && (
        <div className="mt-5 space-y-3">
          {/* Metrics summary bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[var(--border-default)] border border-[var(--border-default)] rounded-md overflow-hidden tactile-surface">
            <div className="bg-[var(--surface)] p-3 flex items-center justify-between">
              <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase">TOTAL SOURCES</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">{sources.length}</span>
            </div>
            <div className="bg-[var(--surface)] p-3 flex items-center justify-between">
              <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase">INDEXED CHUNKS</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--accent)]">{totalChunks}</span>
            </div>
            <div className="bg-[var(--surface)] p-3 flex items-center justify-between">
              <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase">STORAGE</span>
              <span className="font-mono text-sm font-semibold tabular-nums text-[var(--text-primary)]">{totalSizeFormatted} MB</span>
            </div>
            <div className="bg-[var(--surface)] p-3 flex items-center justify-between">
              <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase">RAG SCOPE</span>
              <span className="font-mono text-xs font-semibold text-[var(--color-local)]">
                {selectedSourceIds.length === 0 ? 'ALL ACTIVE' : `${selectedSourceIds.length} FILTERED`}
              </span>
            </div>
          </div>

          {/* Search, Filter chips & Layout switcher */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--text-tertiary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter documents by name..."
                  className="w-full pl-8 pr-3 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] font-sans"
                />
              </div>

              {/* Type Filter dropdown / pills */}
              <div className="flex items-center bg-[var(--surface)] p-0.5 rounded-lg border border-[var(--border-default)] text-[10px] font-mono">
                {['all', 'pdf', 'docx', 'txt', 'markdown'].map((t) => (
                  <button
                    key={t}
                    onClick={() => setFilterType(t)}
                    className={`px-2 py-1 rounded capitalize transition-all cursor-pointer ${
                      filterType === t
                        ? 'bg-[var(--surface-raised)] text-[var(--text-primary)] font-semibold shadow-xs'
                        : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    {t === 'all' ? 'All' : t.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Layout Toggle & Selection Controls */}
            <div className="flex items-center justify-between sm:justify-end gap-3 text-xs font-mono">
              <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                <button
                  onClick={selectAllSources}
                  className="hover:text-[var(--text-primary)] transition-colors hover:underline cursor-pointer"
                >
                  Select All
                </button>
                <span className="text-[var(--text-tertiary)]">·</span>
                <button
                  onClick={clearSourceSelection}
                  className="hover:text-[var(--text-primary)] transition-colors hover:underline cursor-pointer"
                >
                  Reset Scope
                </button>
              </div>

              <div className="h-4 w-px bg-[var(--border-subtle)]" />

              <div className="flex items-center bg-[var(--surface)] p-0.5 rounded-lg border border-[var(--border-default)]">
                <button
                  onClick={() => setViewLayout('grid')}
                  className={`p-1.5 rounded transition-all cursor-pointer ${
                    viewLayout === 'grid'
                      ? 'bg-[var(--surface-raised)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                  }`}
                  title="Card Grid view"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewLayout('table')}
                  className={`p-1.5 rounded transition-all cursor-pointer ${
                    viewLayout === 'table'
                      ? 'bg-[var(--surface-raised)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                  }`}
                  title="Detailed Table view"
                >
                  <ListIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Library Catalog: Grid vs Table */}
      <div className="mt-5 flex-1">
        {isLoading && sources.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-[var(--text-tertiary)] text-xs gap-2 font-mono">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
            <span>RETRIEVING SOURCE CATALOGUE...</span>
          </div>
        ) : sources.length === 0 ? (
          <div className="h-80 border border-dashed border-[var(--border-default)] rounded-lg flex flex-col items-center justify-center p-8 text-center bg-[var(--surface)]">
            <div className="w-12 h-12 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-default)] flex items-center justify-center text-[var(--accent)] mb-3 shadow-xs tactile-surface">
              <BookOpen className="w-6 h-6 stroke-1.5" />
            </div>
            <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif">
              No documents in this library yet
            </h3>
            <p className="text-xs text-[var(--text-secondary)] max-w-sm mt-1 mb-5 font-sans leading-relaxed">
              Import course syllabus, textbooks, research papers, or study notes to ground your evaluations and inquiries in verified facts.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => activeWorkspace && selectAndImportFile(activeWorkspace.id)}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
              >
                Import First Document
              </button>
              <button
                onClick={() => setIsPasting(true)}
                className="px-4 py-2 rounded-lg bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
              >
                Paste Plain Text
              </button>
            </div>
          </div>
        ) : filteredSources.length === 0 ? (
          <div className="text-center py-16 text-xs text-[var(--text-tertiary)] font-serif italic">
            No documents matching "{searchQuery}".
          </div>
        ) : viewLayout === 'grid' ? (
          /* Grid View */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSources.map((source) => {
              const isSelected =
                selectedSourceIds.length === 0 || selectedSourceIds.includes(source.id)

              return (
                <div
                  key={source.id}
                  onClick={() => toggleSourceSelection(source.id)}
                  className={`p-4 rounded-md border transition-all cursor-pointer flex flex-col justify-between select-none tactile-surface group ${
                    isSelected
                      ? 'bg-[var(--surface)] border-[var(--border-default)] hover:border-[var(--border-strong)] shadow-xs'
                      : 'bg-[var(--canvas-subtle)] border-[var(--border-subtle)] opacity-50 hover:opacity-75'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        {selectedSourceIds.includes(source.id) ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-[var(--text-tertiary)] shrink-0" />
                        )}
                        <span className="p-1 rounded bg-[var(--canvas-subtle)] border border-[var(--border-subtle)]">
                          {getSourceIcon(source.type)}
                        </span>
                        <span className="text-xs font-medium text-[var(--text-primary)] truncate font-serif">
                          {source.name}
                        </span>
                      </div>
                      {renderStatus(source.status, source.errorMessage)}
                    </div>

                    <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--text-tertiary)] mt-3">
                      <span className="tabular-nums">
                        {source.chunkCount || 0} chunks
                      </span>
                      <span>·</span>
                      {source.fileSize ? (
                        <span>{(source.fileSize / 1024).toFixed(1)} KB</span>
                      ) : (
                        <span>Text source</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] font-mono text-[var(--text-tertiary)]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setInspectedSource(source)
                      }}
                      className="flex items-center gap-1 hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      <Info className="w-3 h-3" />
                      <span>Details</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <span>
                        {new Date(source.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric'
                        })}
                      </span>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation()
                          if (activeWorkspace) {
                            addToast({
                              type: 'info',
                              title: 'Re-indexing Source',
                              message: `Re-indexing "${source.name}"...`
                            })
                            await reindexSource(source.id, activeWorkspace.id)
                          }
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-tertiary)] hover:text-[var(--accent)] rounded transition-all cursor-pointer"
                        title="Re-index document"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          if (activeWorkspace && confirm(`Remove "${source.name}" from library?`)) {
                            deleteSource(source.id, activeWorkspace.id)
                          }
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-tertiary)] hover:text-[var(--color-danger)] rounded transition-all cursor-pointer"
                        title="Delete source"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          /* Table View */
          <div className="bg-[var(--surface)] border border-[var(--border-default)] rounded-md overflow-hidden tactile-surface">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-raised)] text-[10px] font-mono uppercase tracking-wider text-[var(--text-tertiary)]">
                  <th className="p-3.5 pl-4 w-10">
                    <span className="sr-only">Select</span>
                  </th>
                  <th className="p-3.5">Document Title</th>
                  <th className="p-3.5">Format</th>
                  <th className="p-3.5">Indexed Chunks</th>
                  <th className="p-3.5">Size</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Added</th>
                  <th className="p-3.5 text-right pr-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-xs font-sans">
                {filteredSources.map((source) => {
                  const isSelected =
                    selectedSourceIds.length === 0 || selectedSourceIds.includes(source.id)

                  return (
                    <tr
                      key={source.id}
                      onClick={() => toggleSourceSelection(source.id)}
                      className={`cursor-pointer transition-colors hover:bg-[var(--surface-hover)] ${
                        isSelected ? '' : 'opacity-50'
                      }`}
                    >
                      <td className="p-3.5 pl-4">
                        {selectedSourceIds.includes(source.id) ? (
                          <CheckSquare className="w-3.5 h-3.5 text-[var(--accent)]" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
                        )}
                      </td>
                      <td className="p-3.5 font-serif font-medium text-[var(--text-primary)]">
                        <div className="flex items-center gap-2">
                          {getSourceIcon(source.type)}
                          <span className="truncate max-w-sm">{source.name}</span>
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-[11px] uppercase text-[var(--text-secondary)]">
                        {source.type}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {source.chunkCount || 0}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                        {source.fileSize ? `${(source.fileSize / 1024).toFixed(1)} KB` : '—'}
                      </td>
                      <td className="p-3.5">
                        {renderStatus(source.status, source.errorMessage)}
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-[var(--text-tertiary)]">
                        {new Date(source.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric'
                        })}
                      </td>
                      <td className="p-3.5 text-right pr-4">
                        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setInspectedSource(source)}
                            className="p-1 rounded text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-raised)] transition-colors"
                            title="Inspect details"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (activeWorkspace) {
                                addToast({
                                  type: 'info',
                                  title: 'Re-indexing Source',
                                  message: `Re-indexing "${source.name}"...`
                                })
                                await reindexSource(source.id, activeWorkspace.id)
                              }
                            }}
                            className="p-1 rounded text-[var(--text-tertiary)] hover:text-[var(--accent)] hover:bg-[var(--surface-raised)] transition-colors"
                            title="Re-index document"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (activeWorkspace && confirm(`Remove "${source.name}"?`)) {
                                deleteSource(source.id, activeWorkspace.id)
                              }
                            }}
                            className="p-1 rounded text-[var(--text-tertiary)] hover:text-[var(--color-danger)] hover:bg-[var(--surface-raised)] transition-colors"
                            title="Delete source"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Document Inspector Drawer/Modal */}
      {inspectedSource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-6 tactile-dialog space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2 min-w-0 pr-2">
                {getSourceIcon(inspectedSource.type)}
                <h3 className="font-serif font-semibold text-base text-[var(--text-primary)] truncate">
                  {inspectedSource.name}
                </h3>
              </div>
              <button
                onClick={() => setInspectedSource(null)}
                className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] space-y-1">
                <div className="text-[10px] uppercase text-[var(--text-tertiary)]">DOCUMENT TYPE</div>
                <div className="text-[var(--text-primary)] font-semibold uppercase">{inspectedSource.type}</div>
              </div>
              <div className="p-3 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] space-y-1">
                <div className="text-[10px] uppercase text-[var(--text-tertiary)]">INGESTION STATUS</div>
                <div>{renderStatus(inspectedSource.status, inspectedSource.errorMessage)}</div>
              </div>
              <div className="p-3 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] space-y-1">
                <div className="text-[10px] uppercase text-[var(--text-tertiary)]">INDEXED CHUNKS</div>
                <div className="text-[var(--text-primary)] font-semibold tabular-nums">{inspectedSource.chunkCount || 0} chunks</div>
              </div>
              <div className="p-3 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] space-y-1">
                <div className="text-[10px] uppercase text-[var(--text-tertiary)]">FILE SIZE</div>
                <div className="text-[var(--text-primary)] font-semibold tabular-nums">
                  {inspectedSource.fileSize ? `${(inspectedSource.fileSize / 1024).toFixed(1)} KB` : 'Dynamic string'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-md bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)] space-y-1">
              <div className="text-[10px] uppercase text-[var(--text-tertiary)]">STORAGE PATH / IDENTIFIER</div>
              <div className="truncate text-[var(--text-primary)]">{inspectedSource.storedPath || inspectedSource.originalPath || `workspace://${activeWorkspace?.id}/source/${inspectedSource.id}`}</div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              <button
                onClick={() => {
                  if (activeWorkspace && confirm(`Remove "${inspectedSource.name}" from library?`)) {
                    deleteSource(inspectedSource.id, activeWorkspace.id)
                    setInspectedSource(null)
                  }
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Document</span>
              </button>

              <button
                onClick={() => setInspectedSource(null)}
                className="px-4 py-1.5 rounded-lg bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paste Raw Text Modal */}
      {isPasting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl p-6 tactile-dialog">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] mb-3">
              <h3 className="text-base font-semibold text-[var(--text-primary)] font-serif">
                Add Text or Markdown Manuscript
              </h3>
              <button
                onClick={() => setIsPasting(false)}
                className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mb-4 font-sans leading-relaxed">
              Paste lecture transcripts, reference outlines, or excerpts directly into the library.
            </p>

            <form onSubmit={handlePasteSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1">
                    Document Title
                  </label>
                  <input
                    type="text"
                    value={pasteName}
                    onChange={(e) => setPasteName(e.target.value)}
                    placeholder="e.g. Chapter_3_Notes.txt"
                    className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] font-sans"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1">
                    Format
                  </label>
                  <select
                    value={pasteType}
                    onChange={(e) => setPasteType(e.target.value as SourceType)}
                    className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] focus:outline-none font-sans"
                  >
                    <option value="txt">Plain Text</option>
                    <option value="markdown">Markdown</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-[var(--text-tertiary)] uppercase tracking-wider mb-1">
                  Manuscript Content
                </label>
                <textarea
                  value={pasteContent}
                  onChange={(e) => setPasteContent(e.target.value)}
                  rows={8}
                  placeholder="Paste reference text or study notes here..."
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] resize-none font-mono"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setIsPasting(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
                >
                  Index Source
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
