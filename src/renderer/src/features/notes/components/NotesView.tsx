import React, { useEffect, useState, useRef } from 'react'
import {
  Plus,
  Trash2,
  Save,
  BookOpen,
  Loader2,
  Search,
  Bold,
  Italic,
  Heading2,
  Quote,
  List,
  Code,
  Eye,
  Edit3,
  Columns,
  Clock,
  Download
} from 'lucide-react'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useNoteStore } from '../store/noteStore'
import { Prose } from '../../../common/Prose'
import type { NoteExportFormat } from '@shared/types/sync'

export const NotesView: React.FC = () => {
  const { activeWorkspace } = useWorkspaceStore()
  const {
    notes,
    activeNote,
    isLoading,
    loadNotes,
    setActiveNote,
    createNote,
    updateNote,
    deleteNote
  } = useNoteStore()

  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [isSaved, setIsSaved] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<'edit' | 'split' | 'preview'>('split')
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [exportStatus, setExportStatus] = useState<string | null>(null)

  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (activeWorkspace) {
      loadNotes(activeWorkspace.id)
    }
  }, [activeWorkspace])

  useEffect(() => {
    if (activeNote) {
      setTitle(activeNote.title)
      setContent(activeNote.content)
      setIsSaved(true)
    } else {
      setTitle('')
      setContent('')
      setIsSaved(true)
    }
  }, [activeNote])

  // Save shortcut (Cmd+S / Ctrl+S)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeNote, title, content, activeWorkspace])

  const handleCreateNote = async () => {
    if (!activeWorkspace) return
    const newNote = await createNote({
      workspaceId: activeWorkspace.id,
      title: 'Untitled Manuscript',
      content: ''
    })
    setActiveNote(newNote)
    setTimeout(() => {
      textareaRef.current?.focus()
    }, 50)
  }

  const handleSave = async () => {
    if (!activeNote || !activeWorkspace) return
    await updateNote(activeNote.id, {
      title: title.trim() || 'Untitled Manuscript',
      content
    })
    setIsSaved(true)
  }

  const handleExport = async (format: NoteExportFormat, allNotes = false) => {
    setExportMenuOpen(false)
    setExportStatus(null)
    try {
      const res = allNotes && activeWorkspace
        ? await window.learnTest.export.exportAllNotes(activeWorkspace.id, format)
        : activeNote
          ? await window.learnTest.export.exportNote(activeNote.id, format)
          : null
      if (res && !res.canceled) {
        setExportStatus(`Exported ${res.fileName || format.toUpperCase()}`)
        setTimeout(() => setExportStatus(null), 3500)
      }
    } catch (err) {
      setExportStatus(err instanceof Error ? err.message : 'Export failed')
      setTimeout(() => setExportStatus(null), 4000)
    }
  }

  const insertFormatting = (prefix: string, suffix: string = '') => {
    if (!textareaRef.current) return
    const textarea = textareaRef.current
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = content.substring(start, end)
    const replacement = `${prefix}${selectedText || 'text'}${suffix}`

    const newContent =
      content.substring(0, start) + replacement + content.substring(end)
    setContent(newContent)
    setIsSaved(false)

    setTimeout(() => {
      textarea.focus()
      const newCursor = start + prefix.length + (selectedText ? selectedText.length : 4)
      textarea.setSelectionRange(newCursor, newCursor)
    }, 0)
  }

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0
  const charCount = content.length
  const readingTime = Math.max(1, Math.ceil(wordCount / 200))

  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase())
  )

  // Safe markdown rendering for scholarly reading preview (no raw HTML injection)
  const renderMarkdown = (text: string) => {
    if (!text.trim()) {
      return (
        <div className="h-full flex items-center justify-center text-xs font-serif italic text-[var(--text-tertiary)]">
          Empty manuscript. Begin writing in the editor.
        </div>
      )
    }
    return <Prose content={text} />
  }

  return (
    <div className="h-full flex overflow-hidden select-none bg-[var(--canvas)]">
      {/* Manuscript Sidebar / Table of Contents */}
      <div className="w-72 border-r border-[var(--border-subtle)] bg-[var(--surface)] flex flex-col shrink-0">
        {/* Header */}
        <div className="p-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="text-xs font-serif font-semibold text-[var(--text-primary)]">
              Manuscripts
            </span>
            <span className="px-1.5 py-0.2 rounded-full bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] font-mono text-[10px] text-[var(--text-secondary)]">
              {notes.length}
            </span>
          </div>

          <button
            onClick={handleCreateNote}
            disabled={!activeWorkspace}
            className="flex items-center gap-1 px-2.5 py-1 bg-[var(--surface-raised)] hover:bg-[var(--surface-hover)] border border-[var(--border-default)] rounded-md text-[11px] font-mono uppercase tracking-wider text-[var(--text-primary)] transition-all tactile-btn cursor-pointer"
            title="Create new note (Cmd+N)"
          >
            <Plus className="w-3 h-3 text-[var(--accent)]" />
            <span>New</span>
          </button>
        </div>

        {/* Search Filter */}
        <div className="p-2 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] rounded-md text-xs">
            <Search className="w-3 h-3 text-[var(--text-tertiary)] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search manuscripts..."
              className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none font-sans"
            />
          </div>
        </div>

        {/* Notes List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {isLoading && notes.length === 0 ? (
            <div className="flex items-center justify-center p-6 text-xs font-mono text-[var(--text-tertiary)] gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />
              <span>RETRIEVING NOTES...</span>
            </div>
          ) : notes.length === 0 ? (
            <div className="text-center py-12 px-4 text-xs text-[var(--text-tertiary)] font-serif italic space-y-2">
              <BookOpen className="w-6 h-6 mx-auto opacity-30 stroke-1" />
              <div>No study notes in this workspace.</div>
              <button
                onClick={handleCreateNote}
                className="text-[11px] font-mono text-[var(--accent)] hover:underline block mx-auto mt-1 cursor-pointer"
              >
                + Create first note
              </button>
            </div>
          ) : filteredNotes.length === 0 ? (
            <div className="text-center py-8 text-xs text-[var(--text-tertiary)] font-serif italic">
              No matching notes found.
            </div>
          ) : (
            filteredNotes.map((n) => {
              const isActive = activeNote?.id === n.id
              const preview = n.content.replace(/[#*>`_]/g, '').trim().slice(0, 75)
              return (
                <div
                  key={n.id}
                  onClick={() => setActiveNote(n)}
                  className={`group flex flex-col p-2.5 rounded-md cursor-pointer transition-all border tactile-btn ${
                    isActive
                      ? 'bg-[var(--surface-raised)] border-[var(--border-strong)] shadow-xs'
                      : 'border-transparent hover:border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className={`truncate font-serif text-[13px] font-medium ${isActive ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'}`}>
                      {n.title || 'Untitled Manuscript'}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        if (activeWorkspace && confirm(`Permanently delete note "${n.title}"?`)) {
                          deleteNote(n.id, activeWorkspace.id)
                        }
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-tertiary)] hover:text-[var(--color-danger)] rounded transition-all shrink-0"
                      title="Delete note"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  {preview && (
                    <p className="text-[11px] text-[var(--text-tertiary)] line-clamp-1 font-sans leading-tight">
                      {preview}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-1.5 text-[10px] font-mono text-[var(--text-tertiary)]">
                    <span>
                      {new Date(n.updatedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                    <span>·</span>
                    <span>{n.content.trim() ? n.content.trim().split(/\s+/).length : 0}w</span>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Main Manuscript Workspace */}
      <div className="flex-1 flex flex-col min-w-0 bg-[var(--surface)] overflow-hidden">
        {activeNote ? (
          <div className="flex-1 flex flex-col h-full overflow-hidden">
            {/* Top Toolbar: Formatting, View Modes & Save Status */}
            <div className="px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--surface-raised)] flex flex-wrap items-center justify-between shrink-0 gap-2">
              {/* Left: Quick Markdown Formatting Toolbar */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => insertFormatting('**', '**')}
                  className="p-1.5 rounded hover:bg-[var(--surface)] hover:text-[var(--text-primary)] text-[var(--text-secondary)] transition-colors"
                  title="Bold (**text**)"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('*', '*')}
                  className="p-1.5 rounded hover:bg-[var(--surface)] hover:text-[var(--text-primary)] text-[var(--text-secondary)] transition-colors"
                  title="Italic (*text*)"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('### ')}
                  className="p-1.5 rounded hover:bg-[var(--surface)] hover:text-[var(--text-primary)] text-[var(--text-secondary)] transition-colors"
                  title="Heading (### Title)"
                >
                  <Heading2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('> ')}
                  className="p-1.5 rounded hover:bg-[var(--surface)] hover:text-[var(--text-primary)] text-[var(--text-secondary)] transition-colors"
                  title="Blockquote (> quote)"
                >
                  <Quote className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('- ')}
                  className="p-1.5 rounded hover:bg-[var(--surface)] hover:text-[var(--text-primary)] text-[var(--text-secondary)] transition-colors"
                  title="Bullet List (- item)"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => insertFormatting('```\n', '\n```')}
                  className="p-1.5 rounded hover:bg-[var(--surface)] hover:text-[var(--text-primary)] text-[var(--text-secondary)] transition-colors"
                  title="Code Block"
                >
                  <Code className="w-3.5 h-3.5" />
                </button>

                <div className="h-4 w-px bg-[var(--border-subtle)] mx-1" />

                {/* View Mode Switcher */}
                <div className="flex items-center bg-[var(--canvas-subtle)] p-0.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => setViewMode('edit')}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      viewMode === 'edit'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs font-semibold'
                        : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                    }`}
                    title="Editor only"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('split')}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      viewMode === 'split'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs font-semibold'
                        : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                    }`}
                    title="Side-by-side Split"
                  >
                    <Columns className="w-3 h-3" />
                    <span>Split</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                      viewMode === 'preview'
                        ? 'bg-[var(--surface)] text-[var(--text-primary)] shadow-xs font-semibold'
                        : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
                    }`}
                    title="Reading preview"
                  >
                    <Eye className="w-3 h-3" />
                    <span>Preview</span>
                  </button>
                </div>
              </div>

              {/* Right: Telemetry & Save Button */}
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-[var(--text-tertiary)]">
                  <span className="tabular-nums">{wordCount}w ({charCount}c)</span>
                  <span>·</span>
                  <span className="flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3" />
                    ~{readingTime}m read
                  </span>
                  <span>·</span>
                  <span>
                    {isSaved ? (
                      <span className="text-[var(--text-tertiary)]">SAVED</span>
                    ) : (
                      <span className="text-[var(--color-warning)] font-medium">UNSAVED</span>
                    )}
                  </span>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setExportMenuOpen((v) => !v)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] cursor-pointer"
                    title="Export note as PDF, TXT, or DOCX"
                  >
                    <Download className="w-3 h-3" />
                    <span>Export</span>
                  </button>
                  {exportMenuOpen && (
                    <div className="absolute right-0 mt-1.5 w-44 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] shadow-xl z-40 py-1 text-xs font-mono">
                      <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
                        Current note
                      </div>
                      <button
                        type="button"
                        onClick={() => handleExport('pdf', false)}
                        className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-hover)] text-[var(--text-primary)] cursor-pointer"
                      >
                        Export as PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport('docx', false)}
                        className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-hover)] text-[var(--text-primary)] cursor-pointer"
                      >
                        Export as DOCX
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport('txt', false)}
                        className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-hover)] text-[var(--text-primary)] cursor-pointer"
                      >
                        Export as TXT
                      </button>
                      <div className="my-1 border-t border-[var(--border-subtle)]" />
                      <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
                        All workspace notes
                      </div>
                      <button
                        type="button"
                        onClick={() => handleExport('pdf', true)}
                        className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-hover)] text-[var(--text-primary)] cursor-pointer"
                      >
                        All as PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport('docx', true)}
                        className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-hover)] text-[var(--text-primary)] cursor-pointer"
                      >
                        All as DOCX
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport('txt', true)}
                        className="w-full text-left px-3 py-1.5 hover:bg-[var(--surface-hover)] text-[var(--text-primary)] cursor-pointer"
                      >
                        All as TXT
                      </button>
                    </div>
                  )}
                </div>

                <button
                  onClick={handleSave}
                  disabled={isSaved}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-mono uppercase tracking-wider transition-all tactile-btn cursor-pointer ${
                    isSaved
                      ? 'bg-[var(--surface)] text-[var(--text-tertiary)] border border-[var(--border-subtle)] opacity-50'
                      : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white shadow-xs'
                  }`}
                  title="Save changes (⌘S)"
                >
                  <Save className="w-3 h-3" />
                  <span>Save</span>
                </button>
              </div>
            </div>

            {/* Note Title Input */}
            {exportStatus && (
              <div className="mx-8 mt-3 px-3 py-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-xs font-mono text-emerald-400">
                {exportStatus}
              </div>
            )}
            <div className="px-8 pt-6 pb-2 shrink-0">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  setIsSaved(false)
                }}
                placeholder="Manuscript Title..."
                className="w-full text-2xl font-serif font-semibold bg-transparent text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none tracking-tight"
              />
            </div>

            {/* Note Body: View Mode Dependent */}
            <div className="flex-1 flex overflow-hidden p-8 pt-2 gap-6">
              {/* Editor Pane */}
              {(viewMode === 'edit' || viewMode === 'split') && (
                <div className={`flex-1 flex flex-col h-full ${viewMode === 'split' ? 'border-r border-[var(--border-subtle)] pr-6' : ''}`}>
                  <textarea
                    ref={textareaRef}
                    value={content}
                    onChange={(e) => {
                      setContent(e.target.value)
                      setIsSaved(false)
                    }}
                    placeholder="Record hypotheses, formulas, lecture takeaways, and analytical synthesis here (Markdown supported)..."
                    className="flex-1 w-full bg-transparent text-[15px] leading-relaxed text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none resize-none font-serif selection:bg-[var(--accent)] selection:text-white"
                  />
                </div>
              )}

              {/* Preview Pane */}
              {(viewMode === 'preview' || viewMode === 'split') && (
                <div className="flex-1 h-full overflow-y-auto pr-2">
                  <div className="max-w-prose">
                    {renderMarkdown(content)}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center text-[var(--text-tertiary)] p-8">
            <BookOpen className="w-10 h-10 mb-3 opacity-30 stroke-1" />
            <h3 className="font-serif text-base font-semibold text-[var(--text-primary)] mb-1">
              No Active Manuscript
            </h3>
            <p className="text-xs text-[var(--text-secondary)] font-sans max-w-sm mb-4">
              Select an existing entry from the index or compose a new scholarly manuscript.
            </p>
            <button
              onClick={handleCreateNote}
              disabled={!activeWorkspace}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-mono uppercase tracking-wider text-white transition-all tactile-btn cursor-pointer"
            >
              + New Manuscript
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
