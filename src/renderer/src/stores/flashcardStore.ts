import { create } from 'zustand'
import type {
  Flashcard,
  CreateFlashcardDTO,
  GenerateFlashcardsDTO,
  ReviewFlashcardDTO
} from '@shared/types/flashcard'

interface FlashcardState {
  flashcards: Flashcard[]
  isLoading: boolean
  isGenerating: boolean
  error: string | null

  loadFlashcards: (workspaceId: string) => Promise<void>
  createFlashcard: (dto: CreateFlashcardDTO) => Promise<Flashcard>
  generateFlashcards: (dto: GenerateFlashcardsDTO) => Promise<Flashcard[]>
  reviewFlashcard: (dto: ReviewFlashcardDTO) => Promise<void>
  deleteFlashcard: (id: string, workspaceId: string) => Promise<void>
}

export const useFlashcardStore = create<FlashcardState>((set, get) => ({
  flashcards: [],
  isLoading: false,
  isGenerating: false,
  error: null,

  loadFlashcards: async (workspaceId) => {
    set({ isLoading: true, error: null })
    try {
      const list = await window.learnTest.flashcards.list(workspaceId)
      set({ flashcards: list })
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    } finally {
      set({ isLoading: false })
    }
  },

  createFlashcard: async (dto) => {
    try {
      const card = await window.learnTest.flashcards.create(dto)
      set((state) => ({ flashcards: [card, ...state.flashcards] }))
      return card
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
      throw err
    }
  },

  generateFlashcards: async (dto) => {
    set({ isGenerating: true, error: null })
    try {
      const cards = await window.learnTest.flashcards.generate(dto)
      set((state) => ({ flashcards: [...cards, ...state.flashcards] }))
      return cards
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      set({ error: msg })
      throw err
    } finally {
      set({ isGenerating: false })
    }
  },

  reviewFlashcard: async (dto) => {
    try {
      const updated = await window.learnTest.flashcards.review(dto)
      set((state) => ({
        flashcards: state.flashcards.map((f) => (f.id === dto.flashcardId ? updated : f))
      }))
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  },

  deleteFlashcard: async (id, workspaceId) => {
    try {
      await window.learnTest.flashcards.delete(id)
      await get().loadFlashcards(workspaceId)
    } catch (err: unknown) {
      set({ error: err instanceof Error ? err.message : String(err) })
    }
  }
}))
