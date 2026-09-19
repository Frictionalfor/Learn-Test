export interface Flashcard {
  id: string
  workspaceId: string
  front: string
  back: string
  difficulty?: 'easy' | 'medium' | 'hard' | null
  reviewCount: number
  correctCount: number
  incorrectCount: number
  nextReviewAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateFlashcardDTO {
  workspaceId: string
  front: string
  back: string
  difficulty?: 'easy' | 'medium' | 'hard'
}

export interface GenerateFlashcardsDTO {
  workspaceId: string
  count: number
  topic?: string
  sourceIds?: string[]
  modelId?: string
}

export interface ReviewFlashcardDTO {
  flashcardId: string
  isCorrect: boolean
}
