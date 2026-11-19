import type { AppErrorDescriptor } from "@src/app.exception.js"
import { AppException } from "@src/app.exception.js"

/**
 * Returns a copy of a static error descriptor with an added `developerMessage`.
 *
 * @param descriptor - Base module error from `constants/errors.ts` (keeps `message` and `persianTranslation` unchanged)
 * @param developerMessage - Technical context shown to developers in non-production responses
 *
 * @returns Descriptor ready to pass to {@link AppException} or `handlePrismaErrors`
 *
 * @example
 * ```ts
 * throw new AppException(
 *   withDeveloperMessage(UserErrors.UserNotFound, `No user found for id "${id}"`),
 * )
 * ```
 */
export function withDeveloperMessage(
  descriptor: AppErrorDescriptor,
  developerMessage: string,
): AppErrorDescriptor {
  return { ...descriptor, developerMessage }
}

/**
 * Formats named context fields as `key="value"` pairs for use in `developerMessage`.
 *
 * @param fields - Context key/value map; `null`, `undefined`, and empty strings are omitted
 *
 * @returns Comma-separated `key="value"` string, or an empty string when no fields remain
 *
 * @example
 * ```ts
 * withDeveloperMessage(
 *   UserErrors.UserNotFound,
 *   `User is missing (${formatErrorContext({ userId, username }) || "unknown user"})`,
 * )
 * ```
 */
export function formatErrorContext(
  fields: Record<string, string | number | boolean | null | undefined>,
): string {
  return Object.entries(fields)
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([key, value]) => `${key}="${value}"`)
    .join(", ")
}

/**
 * Whether a caught value is the given domain error, matched by its `(module, code)` pair — the
 * only globally unique identity of an `AppErrorDescriptor` (`code` restarts at 1 per module).
 *
 * @param error - The caught value (anything a `catch` may receive)
 * @param descriptor - The error descriptor to match against, e.g. `AuthErrors.AccessDenied`
 *
 * @returns `true` only for an {@link AppException} carrying the descriptor's `module` and `code`
 *
 * @example
 * ```ts
 * try {
 *   await this.userService.readMe(userId)
 * } catch (error) {
 *   if (isAppError(error, UserErrors.UserNotFound)) {
 *     throw new AppException(AuthErrors.UserIsNotAuthorized)
 *   }
 *   throw error
 * }
 * ```
 */
export function isAppError(error: unknown, descriptor: AppErrorDescriptor): boolean {
  return (
    error instanceof AppException &&
    error.module === descriptor.module &&
    error.code === descriptor.code
  )
}
