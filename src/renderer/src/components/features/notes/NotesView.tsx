import React, { useEffect, useState } from 'react'
import { Edit3, Plus, Trash2, Save, Loader2 } from 'lucide-react'
import { useWorkspaceStore } from '../../../stores/workspaceStore'
import { useNoteStore } from '../../../stores/noteStore'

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
    }
  }, [activeNote])

  const handleCreate = async () => {
    if (!activeWorkspace) return
    const note = await createNote({
      workspaceId: activeWorkspace.id,
      title: 'New Note',
      content: ''
    })
    setActiveNote(note)
  }

  const handleSave = async () => {
    if (!activeNote) return
    await updateNote(activeNote.id, { title, content })
    setIsSaved(true)
  }

  return (
    <div className="h-full flex overflow-hidden">
      {/* Notes List */}
      <div className="w-64 border-r border-slate-800 bg-slate-900/30 flex flex-col p-3 shrink-0">
        <button
          onClick={handleCreate}
          disabled={!activeWorkspace}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white rounded-lg transition-colors shadow mb-3"
        >
          <Plus className="w-3.5 h-3.5" />
          New Note
        </button>

        <div className="flex-1 overflow-y-auto space-y-1">
          {isLoading && notes.length === 0 ? (
            <div className="text-center py-6 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1 text-blue-500" />
              Loading notes...
            </div>
          ) : notes.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">No notes yet</div>
          ) : (
            notes.map((n) => {
              const isActive = activeNote?.id === n.id
              return (
                <div
                  key={n.id}
                  onClick={() => setActiveNote(n)}
                  className={`group flex items-center justify-between px-2.5 py-2 rounded-lg cursor-pointer text-xs transition-colors ${
                    isActive
                      ? 'bg-slate-800 text-slate-100 font-medium'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  }`}
                >
                  <span className="truncate pr-1">{n.title}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      if (activeWorkspace && confirm('Delete this note?')) {
                        deleteNote(n.id, activeWorkspace.id)
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 rounded transition-opacity"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Note Editor */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-950 p-6">
        {activeNote ? (
          <div className="flex-1 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  setIsSaved(false)
                }}
                placeholder="Note Title..."
                className="text-lg font-bold bg-transparent text-slate-100 placeholder-slate-600 focus:outline-none flex-1 mr-4"
              />

              <div className="flex items-center gap-2">
                <button
                  onClick={handleSave}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    isSaved
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-blue-600 hover:bg-blue-500 text-white shadow'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  {isSaved ? 'Saved' : 'Save'}
                </button>
              </div>
            </div>

            <textarea
              value={content}
              onChange={(e) => {
                setContent(e.target.value)
                setIsSaved(false)
              }}
              placeholder="Write your study notes, key formulas, summaries, and lecture takeaways here..."
              className="flex-1 w-full bg-transparent text-sm text-slate-200 placeholder-slate-600 focus:outline-none resize-none font-mono leading-relaxed"
            />
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
            <Edit3 className="w-10 h-10 mb-2 opacity-40" />
            <p className="text-sm font-medium">Select or create a note to begin</p>
          </div>
        )}
      </div>
    </div>
  )
}
