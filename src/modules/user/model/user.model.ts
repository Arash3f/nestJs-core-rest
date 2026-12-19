import { Role } from "@prisma/client"
import { type JsonDate, jsonDateSchema } from "@src/common/zod/date.js"
import { z } from "zod"

export const userModelSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    username: z.string(),
    active: z.boolean(),
    role: z.enum(Role),
    createdDate: jsonDateSchema,
    updatedDate: jsonDateSchema,
  })
  .meta({ id: "UserModel" })

/** Prisma may still hold `Date`s; the serializer coerces them via {@link jsonDateSchema}. */
export type UserModel = Omit<z.infer<typeof userModelSchema>, "createdDate" | "updatedDate"> & {
  createdDate: JsonDate
  updatedDate: JsonDate
}
