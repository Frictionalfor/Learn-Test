import { ApplicationError, createAppError, type ErrorCategory } from '@shared/types/error'

const MAX_ERROR_MESSAGE_LENGTH = 360

/**
 * Strips credentials, API keys, authorization headers, and secret query
 * parameters before an error message is surfaced to the renderer or logs.
 */
export function sanitizeErrorMessage(raw: string): string {
  if (!raw) return 'Unexpected error'
  let cleaned = raw
    .replace(/Bearer\s+[A-Za-z0-9._\-+/=]+/gi, 'Bearer [REDACTED]')
    .replace(/Authorization\s*:\s*[^\r\n]+/gi, 'Authorization: [REDACTED]')
    .replace(/(x-goog-api-key|x-api-key)\s*[:=]\s*[^\s,;]+/gi, '$1: [REDACTED]')
    .replace(/([?&](?:key|api_key|token|access_token)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/\b(sk-[A-Za-z0-9_\-]{10,}|AIza[0-9A-Za-z_\-]{20,}|AQ\.[A-Za-z0-9._\-]{20,})\b/g, '[REDACTED]')
    .replace(/\s+/g, ' ')
    .trim()

  if (cleaned.length > MAX_ERROR_MESSAGE_LENGTH) {
    cleaned = `${cleaned.slice(0, MAX_ERROR_MESSAGE_LENGTH)}…`
  }

  return cleaned || 'Unexpected error'
}

export function isAbortError(err: unknown): boolean {
  if (err instanceof ApplicationError && err.code === 'ABORTED') return true
  if (err instanceof Error && (err.name === 'AbortError' || err.message === 'The operation was aborted.')) {
    return true
  }
  return false
}

export function isTimeoutError(err: unknown): boolean {
  if (err instanceof Error && err.name === 'TimeoutError') return true
  const msg = err instanceof Error ? err.message : String(err)
  return /timed?\s*out|ETIMEDOUT|TimeoutError/i.test(msg)
}

/**
 * Converts any provider, network, credential, or abort error into a
 * normalized, sanitized ApplicationError.
 */
export function normalizeAIError(
  err: unknown,
  context?: { providerName?: string; modelName?: string; isLocal?: boolean }
): ApplicationError {
  if (isAbortError(err)) {
    return createAppError('PROVIDER', 'Request cancelled.', 'ABORTED', false)
  }

  const label = context?.providerName
    ? context.modelName
      ? `${context.providerName} (${context.modelName})`
      : context.providerName
    : null

  if (err instanceof ApplicationError) {
    const sanitized = sanitizeErrorMessage(err.message)
    return createAppError(err.category, sanitized, err.code, err.retryable, err.details)
  }

  const rawMsg = err instanceof Error ? err.message : String(err)
  const msg = sanitizeErrorMessage(rawMsg)

  let category: ErrorCategory = 'PROVIDER'
  let retryable = false
  let code = 'PROVIDER_ERROR'

  if (
    /failed to decrypt|credential|api key|unauthorized|invalid.*key|\b401\b|\b403\b/i.test(msg)
  ) {
    category = 'AUTHENTICATION'
    code = 'AUTH_ERROR'
    retryable = false
  } else if (
    isTimeoutError(err) ||
    /ECONNREFUSED|ECONNRESET|ENOTFOUND|EHOSTUNREACH|fetch failed|network error|unreachable|connection failed/i.test(
      msg
    )
  ) {
    category = 'NETWORK'
    code = context?.isLocal ? 'LOCAL_RUNTIME_UNAVAILABLE' : 'NETWORK_ERROR'
    retryable = true
  } else if (/\b(429|502|503|504)\b|high demand|rate limit|overloaded/i.test(msg)) {
    category = 'PROVIDER'
    code = 'PROVIDER_TRANSIENT'
    retryable = true
  }

  let formatted = msg
  if (label && !msg.toLowerCase().includes(label.toLowerCase())) {
    if (context?.isLocal && category === 'NETWORK') {
      formatted = `Local AI runtime ${label} is unavailable: ${msg}`
    } else if (category === 'AUTHENTICATION') {
      formatted = `Authentication failed for ${label}: ${msg}`
    } else {
      formatted = `AI request failed with ${label}: ${msg}`
    }
  }

  return createAppError(category, formatted, code, retryable)
}

/**
 * Normalizes an arbitrary error for safe IPC/UI reporting.
 */
export function formatErrorForUser(err: unknown): ApplicationError {
  if (err instanceof ApplicationError) {
    return createAppError(
      err.category,
      sanitizeErrorMessage(err.message),
      err.code,
      err.retryable,
      err.details
    )
  }
  const msg = sanitizeErrorMessage(err instanceof Error ? err.message : String(err))
  return createAppError('UNKNOWN', msg, 'UNKNOWN_ERROR', false)
}
