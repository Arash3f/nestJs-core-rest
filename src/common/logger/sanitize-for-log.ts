/** Keys whose values are replaced with `[REDACTED]` in request/response logs. */
const SENSITIVE_KEY =
  /^(password|currentpassword|newpassword|passwordhash|refreshtoken|refreshtokenhash|accesstoken|token|secret|authorization)$/i

/** Soft cap so huge list payloads don't flood the log file. */
const MAX_LOG_CHARS = 8_000

/**
 * Deep-clones a value for logging, redacting sensitive keys and truncating large payloads.
 *
 * @param value - Request or response body.
 *
 * @returns A log-safe copy (or a truncation marker).
 *
 * @example
 * ```ts
 * sanitizeForLog({ username: "admin", password: "secret" })
 * // -> { username: "admin", password: "[REDACTED]" }
 * ```
 */
export function sanitizeForLog(value: unknown): unknown {
  if (value === undefined || value === null) {
    return value
  }

  const redacted = redactForLog(value)
  const serialized = safeStringify(redacted)

  if (serialized.length <= MAX_LOG_CHARS) {
    return redacted
  }

  return {
    truncated: true,
    preview: `${serialized.slice(0, MAX_LOG_CHARS)}…`,
    originalLength: serialized.length,
  }
}

/**
 * Recursively replaces sensitive object keys with `[REDACTED]`.
 *
 * @param value - Any JSON-like value.
 *
 * @returns A deep copy with secrets scrubbed.
 */
function redactForLog(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactForLog(item))
  }

  if (value !== null && typeof value === "object" && !(value instanceof Date)) {
    const out: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactForLog(child)
    }
    return out
  }

  return value
}

/**
 * JSON-stringifies a value for size checks; falls back to `String` on failure.
 *
 * @param value - Value to measure.
 *
 * @returns Serialized string.
 */
function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? ""
  } catch {
    return String(value)
  }
}
