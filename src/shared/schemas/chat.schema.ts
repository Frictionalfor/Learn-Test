import { z } from 'zod'

export const chatRequestSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  conversationId: z.string().trim().min(1, 'conversationId is required'),
  prompt: z.string().trim().min(1, 'prompt cannot be empty'),
  modelId: z.string().trim().optional(),
  sourceIds: z.array(z.string()).optional(),
  useLocalOnly: z.boolean().optional()
})

export const chatStreamPayloadSchema = z.object({
  requestId: z.string().trim().min(1, 'requestId is required'),
  request: chatRequestSchema
})
