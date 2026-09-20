import React, { useState, useEffect } from 'react'
import { X, Plus, Folder, Trash2, Check, Archive, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useToastStore } from '../../../core/toastStore'

interface WorkspaceModalProps {
  onClose: () => void
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({ onClose }) => {
  const {
    workspaces,
    archivedWorkspaces,
    activeWorkspace,
    loadArchivedWorkspaces,
    setActiveWorkspace,
    createWorkspace,
    archiveWorkspace,
    restoreWorkspace,
    deleteWorkspace
  } = useWorkspaceStore()

  const { addToast } = useToastStore()

  const [isCreating, setIsCreating] = useState(false)
  const [showArchived, setShowArchived] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState('#2563eb')
  const [error, setError] = useState<string | null>(null)

  // Keyboard accessibility: Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  // Load archived workspaces on open
  useEffect(() => {
    loadArchivedWorkspaces().catch(() => {})
  }, [loadArchivedWorkspaces])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Workspace title is required')
      return
    }

    try {
      const created = await createWorkspace({
        name: name.trim(),
        description: description.trim() || undefined,
        color
      })
      setIsCreating(false)
      setName('')
      setDescription('')
      setError(null)
      addToast({
        type: 'success',
        title: 'Workspace Created',
        message: `Created workspace "${created.name}"`
      })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const handleArchive = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm(`Archive workspace "${name}"? It can be restored at any time.`)) {
      await archiveWorkspace(id)
      addToast({
        type: 'info',
        title: 'Workspace Archived',
        message: `Archived "${name}"`
      })
    }
  }

  const handleRestore = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation()
    await restoreWorkspace(id)
    addToast({
      type: 'success',
      title: 'Workspace Restored',
      message: `Restored "${name}" to active repositories`
    })
  }

  const handleDelete = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirm(`Permanently delete "${name}" and all associated documents, notes, and tests?`)) {
      await deleteWorkspace(id)
      addToast({
        type: 'warning',
        title: 'Workspace Deleted',
        message: `Permanently deleted "${name}"`
      })
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-modal-title"
    >
      <div className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[85vh] tactile-dialog">
        {/* Masthead Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--surface-raised)]">
          <div className="flex items-center gap-2">
            <Folder className="w-4 h-4 text-[var(--accent)]" />
            <h2 id="workspace-modal-title" className="font-serif text-base font-semibold text-[var(--text-primary)]">
              Workspace Registry
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {error && (
            <div className="p-3 bg-red-950/20 border border-[var(--color-danger)] rounded-lg text-xs font-mono text-[var(--color-danger)]">
              ERROR: {error}
            </div>
          )}

          {!isCreating ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-1">
                <span className="font-mono text-[10px] tracking-wider uppercase text-[var(--text-tertiary)]">
                  ACTIVE REPOSITORIES ({workspaces.length})
                </span>
                <button
                  onClick={() => setIsCreating(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-mono uppercase tracking-wider transition-all tactile-btn cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Corpus
                </button>
              </div>

              <div className="space-y-2">
                {workspaces.map((w) => {
                  const isActive = activeWorkspace?.id === w.id
                  return (
                    <div
                      key={w.id}
                      onClick={() => {
                        setActiveWorkspace(w)
                        onClose()
                      }}
                      className={`flex items-center justify-between p-3.5 rounded-md border cursor-pointer transition-all tactile-surface ${
                        isActive
                          ? 'bg-[var(--surface-raised)] border-[var(--accent)] shadow-xs'
                          : 'bg-[var(--canvas-subtle)] border-[var(--border-subtle)] hover:border-[var(--border-default)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: w.color || '#2563eb' }}
                        />
                        <div className="truncate">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate flex items-center gap-2">
                            <span>{w.name}</span>
                            {isActive && (
                              <span className="font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.2 rounded-md bg-[var(--canvas-subtle)] text-[var(--accent)] border border-[var(--border-subtle)]">
                                CURRENT
                              </span>
                            )}
                          </div>
                          {w.description && (
                            <div className="text-[11px] text-[var(--text-tertiary)] truncate mt-0.5 font-sans">
                              {w.description}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {workspaces.length > 1 && !isActive && (
                          <button
                            onClick={(e) => handleArchive(w.id, w.name, e)}
                            className="p-1 text-[var(--text-tertiary)] hover:text-amber-500 transition-colors rounded cursor-pointer"
                            title="Archive workspace"
                            aria-label={`Archive ${w.name}`}
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {workspaces.length > 1 && (
                          <button
                            onClick={(e) => handleDelete(w.id, w.name, e)}
                            className="p-1 text-[var(--text-tertiary)] hover:text-[var(--color-danger)] transition-colors rounded cursor-pointer"
                            title="Delete workspace"
                            aria-label={`Delete ${w.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isActive && <Check className="w-4 h-4 text-[var(--accent)]" />}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Archived Workspaces Drawer */}
              {archivedWorkspaces.length > 0 && (
                <div className="pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setShowArchived((prev) => !prev)}
                    className="flex items-center gap-2 text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] py-1.5 transition-colors cursor-pointer w-full text-left"
                  >
                    {showArchived ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                    <span>ARCHIVED WORKSPACES ({archivedWorkspaces.length})</span>
                  </button>

                  {showArchived && (
                    <div className="space-y-2 mt-2">
                      {archivedWorkspaces.map((aw) => (
                        <div
                          key={aw.id}
                          className="flex items-center justify-between p-3 rounded-md border border-[var(--border-subtle)] bg-[var(--canvas-subtle)]/50 opacity-75 hover:opacity-100 transition-all"
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Archive className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <span className="text-xs text-[var(--text-secondary)] truncate">
                              {aw.name}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => handleRestore(aw.id, aw.name, e)}
                              className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--surface-raised)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--accent)] hover:bg-[var(--surface-hover)] cursor-pointer"
                              title="Restore workspace"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Restore
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleDelete(aw.id, aw.name, e)}
                              className="p-1 text-[var(--text-tertiary)] hover:text-[var(--color-danger)] transition-colors rounded cursor-pointer"
                              title="Delete permanently"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="font-mono text-[11px] text-[var(--text-tertiary)] uppercase tracking-wider">
                CONFIGURE NEW WORKSPACE CORPUS
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                  Corpus Title
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Computer Architecture, Biochemistry, Constitutional Law"
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] font-sans"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
                  Syllabus / Scope Description (Optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Goals, target exams, course code, or thematic scope..."
                  rows={2}
                  className="w-full px-3 py-2 bg-[var(--canvas-subtle)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent)] resize-none font-sans"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-tertiary)] mb-2">
                  Catalog Color Accent
                </label>
                <div className="flex gap-2.5">
                  {[
                    '#2563eb',
                    '#059669',
                    '#7c3aed',
                    '#d97706',
                    '#dc2626',
                    '#0891b2',
                    '#475569'
                  ].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-6 h-6 rounded-full border-2 transition-all cursor-pointer ${
                        color === c ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Color option ${c}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-[var(--border-default)] text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
                >
                  Create
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
