export type ErrorCategory =
  | 'AUTHENTICATION'
  | 'NETWORK'
  | 'PROVIDER'
  | 'DATABASE'
  | 'FILESYSTEM'
  | 'PARSING'
  | 'VALIDATION'
  | 'MODEL'
  | 'SECURITY'
  | 'UNKNOWN'

export interface AppError {
  code: string
  message: string
  category: ErrorCategory
  retryable: boolean
  details?: Record<string, unknown>
}

export function createAppError(
  category: ErrorCategory,
  message: string,
  code = 'APP_ERROR',
  retryable = false,
  details?: Record<string, unknown>
): AppError {
  return { code, message, category, retryable, details }
}
