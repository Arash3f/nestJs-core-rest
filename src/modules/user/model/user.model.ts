import { Role } from "@prisma/client"
import { jsonDateSchema } from "@src/common/zod/date.js"
import { z } from "zod"

export const userModelSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  username: z.string(),
  active: z.boolean(),
  role: z.enum(Role),
  createdDate: jsonDateSchema,
  updatedDate: jsonDateSchema,
})

export type UserModel = z.infer<typeof userModelSchema>
