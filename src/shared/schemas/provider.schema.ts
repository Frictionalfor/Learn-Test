import { z } from 'zod'

export const providerTypeSchema = z.enum([
  'openai',
  'gemini',
  'anthropic',
  'openrouter',
  'ollama',
  'lmstudio',
  'custom'
])

export const saveCredentialSchema = z.object({
  providerId: z.string().trim().min(1, 'providerId is required'),
  name: z.string().trim().min(1, 'name is required').max(100),
  apiKey: z.string().trim().min(1, 'apiKey cannot be empty'),
  isDefault: z.boolean().optional()
})

export const configureProviderSchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(1, 'name is required').max(100),
  type: providerTypeSchema,
  endpoint: z.string().trim().optional(),
  enabled: z.boolean().optional()
})
