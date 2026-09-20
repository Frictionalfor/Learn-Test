import { z } from 'zod'

export const createNoteSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  title: z.string().trim().min(1, 'title is required').max(200),
  content: z.string()
})

export const updateNoteSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().optional()
})
