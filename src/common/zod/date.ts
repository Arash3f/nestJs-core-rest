import { z } from "zod"

/**
 * Date fields for response schemas.
 *
 * Prisma returns `Date` objects; OpenAPI/JSON Schema cannot represent `z.date()`, so values are
 * normalized to ISO-8601 strings before validation. Clients already receive strings over JSON.
 */
export const jsonDateSchema = z.preprocess((value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString()
  return value
}, z.iso.datetime())
