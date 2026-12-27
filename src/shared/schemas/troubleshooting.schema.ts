import { z } from 'zod'

export const createTroubleshootingCaseSchema = z.object({
  workspaceId: z.string().trim().min(1),
  title: z.string().trim().min(1).max(160),
  problem: z.string().trim().min(1).max(8000),
  expectedBehavior: z.string().trim().max(4000).optional().default(''),
  observedBehavior: z.string().trim().max(4000).optional().default('')
})

export const updateTroubleshootingCaseSchema = z.object({
  status: z.enum(['open', 'resolved']).optional(),
  outcome: z.string().max(4000).optional()
}).refine(
  (value) => value.status !== undefined || value.outcome !== undefined,
  'Provide a status or outcome to update'
)

export const analyzeTroubleshootingCaseSchema = z.object({
  workspaceId: z.string().trim().min(1),
  modelId: z.string().trim().max(300).optional(),
  sourceIds: z.array(z.string().trim().min(1)).max(100).optional(),
  useLocalOnly: z.boolean().optional()
})
