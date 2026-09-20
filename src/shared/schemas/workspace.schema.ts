import { z } from 'zod'

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1, 'Workspace name is required').max(100),
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(50).optional(),
  color: z.string().trim().max(50).optional()
})

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  icon: z.string().trim().max(50).optional(),
  color: z.string().trim().max(50).optional()
})

export const workspaceModelSettingsSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  chatModelId: z.string().trim().optional().nullable(),
  summaryModelId: z.string().trim().optional().nullable(),
  quizModelId: z.string().trim().optional().nullable(),
  embeddingModelId: z.string().trim().optional().nullable(),
  updatedAt: z.string().default(() => new Date().toISOString())
})
