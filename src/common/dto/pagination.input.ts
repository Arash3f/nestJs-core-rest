import { booleanFromUnknown } from "@src/common/zod/coercions.js"
import { z } from "zod"

export const DEFAULT_TAKE = 10
export const DEFAULT_SKIP = 0

const pageInteger = z.int().nonnegative()
function coerceOptionalPageValue(value: unknown): unknown {
  if (value === null || (typeof value === "string" && value.trim() === "")) return undefined
  return typeof value === "string" ? Number(value) : value
}

export const pageSizeSchema = z.preprocess(coerceOptionalPageValue, pageInteger.max(200).optional())
export const pageOffsetSchema = z.preprocess(coerceOptionalPageValue, pageInteger.optional())

/**
 * Pagination fragment shared by list endpoints.
 *
 * Defaults (`take: 10`, `skip: 0`, `all: false`) are applied by
 * `convertPaginationToPrismaFilter` when fields are omitted.
 */
export const paginationDataSchema = z
  .object({
    take: pageSizeSchema,
    skip: pageOffsetSchema,
    /**
     * When `true`, skips pagination and returns every matching row (`take`/`skip` are ignored).
     */
    all: booleanFromUnknown.optional(),
  })
  .strict()

export type PaginationData = z.infer<typeof paginationDataSchema>
