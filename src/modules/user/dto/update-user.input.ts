import { Role } from "@prisma/client"
import { idInputSchema } from "@src/common/dto/id.input.js"
import { z } from "zod"

export const updateUserDataInputSchema = z
  .object({
    username: z.string().optional(),
    active: z.boolean().optional(),
    role: z.enum(Role).optional(),
    name: z.string().optional(),
  })
  .strict()
  .meta({ id: "UpdateUserDataInput" })

export type UpdateUserDataInput = z.infer<typeof updateUserDataInputSchema>

export const updateUserInputSchema = z
  .object({
    where: idInputSchema,
    data: updateUserDataInputSchema,
  })
  .strict()
  .meta({ id: "UpdateUserInput" })

export type UpdateUserInput = z.infer<typeof updateUserInputSchema>
