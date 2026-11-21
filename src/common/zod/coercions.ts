import { z } from "zod"

/**
 * Coerces env / query string numbers without turning `""` into `0`.
 *
 * Non-numeric strings are left untouched so the inner `z.number()` rejects them.
 */
export const numberFromUnknown = z.preprocess((value: unknown): unknown => {
  if (typeof value === "number") return value
  if (typeof value !== "string" || value.trim() === "") return value
  const parsed = Number(value)
  return Number.isNaN(parsed) ? value : parsed
}, z.number())

/**
 * Coerces env / query booleans from explicit literals only (`true`/`1`, `false`/`0`).
 *
 * Unknown values are left untouched so the inner `z.boolean()` rejects them instead of
 * treating every non-empty string as `true` (Zod's default `z.coerce.boolean()`).
 */
export const booleanFromUnknown = z.preprocess((value: unknown): unknown => {
  if (typeof value === "boolean") return value
  if (value === "true" || value === "1") return true
  if (value === "false" || value === "0") return false
  return value
}, z.boolean())

/**
 * Trims strings and stringifies numbers; other types pass through for the string check to reject.
 */
export const trimmedString = z.preprocess((value: unknown): unknown => {
  if (typeof value === "number") return String(value)
  if (typeof value === "string") return value.trim()
  return value
}, z.string())
