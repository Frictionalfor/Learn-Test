import { z } from 'zod'

export const sourceTypeSchema = z.enum(['pdf', 'txt', 'markdown', 'docx', 'url', 'other'])

export const importSourceSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  filePath: z.string().trim().optional(),
  rawContent: z.string().optional(),
  fileName: z.string().trim().min(1, 'fileName is required'),
  sourceType: sourceTypeSchema
})
