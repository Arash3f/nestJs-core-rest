import { booleanFromUnknown } from "@src/common/zod/coercions.js"
import { z } from "zod"

/**
 * Sort fragment shared by list endpoints.
 *
 * `descending` defaults to `true` in services when omitted (via `?? true`).
 */
export const sortByDataSchema = z
  .object({
    field: z.string().optional(),
    descending: booleanFromUnknown.optional(),
  })
  .strict()

export type SortByData = z.infer<typeof sortByDataSchema>
