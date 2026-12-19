import { Role } from "@prisma/client"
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
 * Query parameters for listing users (`GET /user`).
 */
export const readUserQuerySchema = z
  .object({
    id: z.uuid().optional(),
    username: z.string().optional(),
    name: z.string().optional(),
    role: z.enum(Role).optional(),
    active: booleanFromUnknown.optional(),
    take: optionalCoercedNumber(0, 200).prefault(10).optional(),
    skip: optionalCoercedNumber(0).prefault(0).optional(),
    sortField: z.string().optional(),
    sortDescending: booleanFromUnknown.prefault(true).optional(),
  })
  .strict()

export type ReadUserQuery = z.infer<typeof readUserQuerySchema>
