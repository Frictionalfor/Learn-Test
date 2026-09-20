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

export class ApplicationError extends Error implements AppError {
  code: string
  category: ErrorCategory
  retryable: boolean
  details?: Record<string, unknown>

  constructor(
    category: ErrorCategory,
    message: string,
    code = 'APP_ERROR',
    retryable = false,
    details?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'ApplicationError'
    this.category = category
    this.code = code
    this.retryable = retryable
    this.details = details
    Object.setPrototypeOf(this, ApplicationError.prototype)
  }
}

export function createAppError(
  category: ErrorCategory,
  message: string,
  code = 'APP_ERROR',
  retryable = false,
  details?: Record<string, unknown>
): ApplicationError {
  return new ApplicationError(category, message, code, retryable, details)
}

