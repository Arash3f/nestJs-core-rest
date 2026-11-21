import { booleanFromUnknown } from "@src/common/zod/coercions.js"
import { z } from "zod"

function optionalCoercedNumber(min: number, max?: number) {
  const bounded = max === undefined ? z.number().min(min) : z.number().min(min).max(max)
  return z.preprocess((value: unknown): unknown => {
    if (value === undefined || value === null || value === "") return undefined
    if (typeof value === "number") return value
    if (typeof value !== "string") return value
    const parsed = Number(value)
    return Number.isNaN(parsed) ? value : parsed
  }, bounded.optional())
}

/**
 * Pagination fragment shared by list endpoints.
 *
 * Defaults (`take: 10`, `skip: 0`, `all: false`) are applied by
 * `convertPaginationToPrismaFilter` when fields are omitted.
 */
export const paginationDataSchema = z
  .object({
    take: optionalCoercedNumber(0, 200),
    skip: optionalCoercedNumber(0),
    /**
     * When `true`, skips pagination and returns every matching row (`take`/`skip` are ignored).
     */
    all: booleanFromUnknown.optional(),
  })
  .strict()

export type PaginationData = z.infer<typeof paginationDataSchema>
