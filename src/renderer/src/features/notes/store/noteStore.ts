import { create } from 'zustand'
import type { Note, CreateNoteDTO, UpdateNoteDTO } from '@shared/types/note'

interface NoteState {
  notes: Note[]
  activeNote: Note | null
  isLoading: boolean
  error: string | null

  loadNotes: (workspaceId: string) => Promise<void>
  setActiveNote: (note: Note | null) => void
  createNote: (dto: CreateNoteDTO) => Promise<Note>
  updateNote: (id: string, dto: UpdateNoteDTO) => Promise<void>
  deleteNote: (id: string, workspaceId: string) => Promise<void>
}

export const useNoteStore = create<NoteState>((set, get) => ({
  notes: [],
  activeNote: null,
  isLoading: false,
  error: null,

  loadNotes: async (workspaceId) => {
    set({ isLoading: true, error: null })
    try {
      const list = await window.learnTest.notes.list(workspaceId)
      set({ notes: list })
      if (!get().activeNote && list.length > 0) {
        set({ activeNote: list[0] })
      }
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  setActiveNote: (note) => set({ activeNote: note }),

  createNote: async (dto) => {
    try {
      const note = await window.learnTest.notes.create(dto)
      set((state) => ({
        notes: [note, ...state.notes],
        activeNote: note
      }))
      return note
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
      throw err
    }
  },

  updateNote: async (id, dto) => {
    try {
      const updated = await window.learnTest.notes.update(id, dto)
      set((state) => ({
        notes: state.notes.map((n) => (n.id === id ? updated : n)),
        activeNote: state.activeNote?.id === id ? updated : state.activeNote
      }))
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  deleteNote: async (id, workspaceId) => {
    try {
      await window.learnTest.notes.delete(id)
      const list = await window.learnTest.notes.list(workspaceId)
      set({
        notes: list,
        activeNote: list.length > 0 ? list[0] : null
      })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  }
}))
