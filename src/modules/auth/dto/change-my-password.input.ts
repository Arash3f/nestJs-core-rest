import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@src/common/constants/password.js"
import { z } from "zod"

export const changeMyPasswordInputSchema = z
  .object({
    currentPassword: z.string(),
    newPassword: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
  })
  .strict()
  .meta({ id: "ChangeMyPasswordInput" })

export type ChangeMyPasswordInput = z.infer<typeof changeMyPasswordInputSchema>
