import { z } from 'zod'

export const summaryTypeSchema = z.enum(['short', 'detailed', 'exam', 'key_concepts'])
export const explainModeSchema = z.enum(['simple', 'deep', 'examples'])

export const summaryRequestSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  sourceId: z.string().trim().optional(),
  type: summaryTypeSchema,
  modelId: z.string().trim().optional(),
  saveToNotes: z.boolean().optional()
})

export const explainRequestSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  concept: z.string().trim().min(1, 'concept cannot be empty'),
  mode: explainModeSchema,
  modelId: z.string().trim().optional()
})
