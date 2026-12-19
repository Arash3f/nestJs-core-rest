import { Role } from "@prisma/client"
import {
  DEFAULT_SKIP,
  DEFAULT_TAKE,
  pageOffsetSchema,
  pageSizeSchema,
} from "@src/common/dto/pagination.input.js"
import { booleanFromUnknown } from "@src/common/zod/coercions.js"
import { z } from "zod"

/**
 * Query parameters for listing users (`GET /user`).
 */
export const readUserQuerySchema = z
  .object({
    id: z.uuid().optional(),
    username: z.string().optional(),
    name: z.string().optional(),
    role: z.enum(Role).optional(),
    active: booleanFromUnknown.optional(),
    take: pageSizeSchema.prefault(DEFAULT_TAKE).optional(),
    skip: pageOffsetSchema.prefault(DEFAULT_SKIP).optional(),
    sortField: z.string().optional(),
    sortDescending: booleanFromUnknown.prefault(true).optional(),
  })
  .strict()

export type ReadUserQuery = z.infer<typeof readUserQuerySchema>
