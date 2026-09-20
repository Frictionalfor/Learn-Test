import { z } from 'zod'

export const createFlashcardSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  front: z.string().trim().min(1, 'front text is required'),
  back: z.string().trim().min(1, 'back text is required'),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional()
})

export const generateFlashcardsSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  count: z.number().int().min(1).max(50),
  topic: z.string().trim().optional(),
  sourceIds: z.array(z.string()).optional(),
  modelId: z.string().trim().optional()
})

export const reviewFlashcardSchema = z.object({
  flashcardId: z.string().trim().min(1, 'flashcardId is required'),
  isCorrect: z.boolean()
})
