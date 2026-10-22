/**
 * Deduplicates an optional id list while preserving first-seen order.
 *
 * @param ids - Optional id list, as it arrives on an input DTO
 *
 * @returns Distinct ids; an empty array when `ids` is missing or empty
 *
 * @example
 * ```ts
 * uniqueIds(["a", "b", "a"]) // ["a", "b"]
 * uniqueIds(undefined) // []
 * ```
 */
export function uniqueIds(ids?: string[] | null): string[] {
  if (!ids?.length) return []
  return [...new Set(ids)]
}
