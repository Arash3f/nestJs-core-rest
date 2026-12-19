import { Role } from "@prisma/client"
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@src/common/constants/password.js"
import { z } from "zod"

export const createUserInputSchema = z
  .object({
    name: z.string(),
    username: z.string(),
    password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
    role: z.enum(Role),
  })
  .strict()
  .meta({ id: "CreateUserInput" })

export type CreateUserInput = z.infer<typeof createUserInputSchema>
