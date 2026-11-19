import type { AppErrorDescriptor } from "@src/app.exception.js"
import { AppException } from "@src/app.exception.js"

/**
 * Rejects a request when two mutually exclusive filter fields are both present, e.g. a read that
 * exposes singular and plural filters side by side (`userId` vs `userIds`), so callers never get
 * ambiguous results.
 *
 * @param pairs - Each entry is `[leftValue, rightValue, error]` — throw when both are defined
 *
 * @throws {AppException} The provided descriptor when both sides of a pair are set (`null` and `undefined` count as unset)
 *
 * @example
 * ```ts
 * assertExclusiveFilters([
 *   [where.userId, where.userIds, UserErrors.ConflictingUserIdFilters],
 *   [where.role, where.roles, UserErrors.ConflictingRoleFilters],
 * ])
 * ```
 */
export function assertExclusiveFilters(
  pairs: ReadonlyArray<readonly [unknown, unknown, AppErrorDescriptor]>,
): void {
  for (const [left, right, error] of pairs) {
    const leftSet = left !== undefined && left !== null
    const rightSet = right !== undefined && right !== null
    if (leftSet && rightSet) {
      throw new AppException(error)
    }
  }
}
