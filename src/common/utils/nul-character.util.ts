/** Postgres text and jsonb cannot hold a NUL character: a query carrying one fails instead of matching nothing. */
const NUL_CHARACTER = "\u0000"

/**
 * Tells whether a parsed request payload carries a NUL character anywhere in it.
 *
 * Strings are checked wherever they sit — the value itself, array elements, and both the keys
 * and the values of plain objects, at any depth. Anything else (numbers, `Date`, `Buffer`, class
 * instances) cannot reach Postgres as text from here and is skipped. The walk is iterative, so a
 * deeply nested payload cannot overflow the stack.
 *
 * @param value - The payload to inspect, e.g. a JSON-parsed request body.
 *
 * @returns `true` when any string or object key in `value` contains a NUL character.
 *
 * @example
 * ```ts
 * containsNulCharacter({ filter: { title: "a\u0000b" } }) // true
 * containsNulCharacter({ ids: ["1", "2"] }) // false
 * ```
 */
export function containsNulCharacter(value: unknown): boolean {
  const pending: unknown[] = [value]

  while (pending.length > 0) {
    const current = pending.pop()

    if (typeof current === "string") {
      if (current.includes(NUL_CHARACTER)) return true
    } else if (Array.isArray(current)) {
      for (const element of current) pending.push(element)
    } else if (isPlainObject(current)) {
      for (const [key, child] of Object.entries(current)) {
        if (key.includes(NUL_CHARACTER)) return true
        pending.push(child)
      }
    }
  }

  return false
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false

  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}
