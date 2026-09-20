import { z } from 'zod'
import { createAppError } from '../types/error'

export const idSchema = z.string().trim().min(1, 'ID must not be empty')
export const optionalIdSchema = z.string().trim().min(1).optional()

export function validateInput<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    const issueMessages = result.error.issues
      .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
      .join('; ')
    throw createAppError(
      'VALIDATION',
      `Validation failed: ${issueMessages}`,
      'VALIDATION_ERROR',
      false,
      { issues: result.error.issues }
    )
  }
  return result.data
}
