import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@src/common/constants/password.js"
import { z } from "zod"

export const registerInputSchema = z
  .object({
    name: z.string(),
    username: z.string(),
    password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
  })
  .strict()
  .meta({ id: "RegisterInput" })

export type RegisterInput = z.infer<typeof registerInputSchema>
