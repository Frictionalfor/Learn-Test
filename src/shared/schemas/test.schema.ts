import { z } from 'zod'

export const questionTypeSchema = z.enum(['mcq', 'true_false', 'short_answer'])

export const generateTestSchema = z.object({
  workspaceId: z.string().trim().min(1, 'workspaceId is required'),
  title: z.string().trim().optional(),
  topic: z.string().trim().optional(),
  sourceIds: z.array(z.string()).optional(),
  questionCount: z.number().int().min(1).max(50),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  types: z.array(questionTypeSchema).optional(),
  timeLimitSeconds: z.number().int().positive().optional(),
  modelId: z.string().trim().optional()
})

export const submitTestSchema = z.object({
  testId: z.string().trim().min(1, 'testId is required'),
  answers: z.array(
    z.object({
      questionId: z.string().trim().min(1),
      userAnswer: z.string(),
      responseTimeMs: z.number().nonnegative().optional()
    })
  )
})
