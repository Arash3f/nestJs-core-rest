import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@src/common/constants/password.js"
import { idInputSchema } from "@src/common/dto/id.input.js"
import { z } from "zod"

export const changePasswordDataInputSchema = z
  .object({
    newPassword: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
  })
  .strict()
  .meta({ id: "ChangePasswordDataInput" })

export type ChangePasswordDataInput = z.infer<typeof changePasswordDataInputSchema>

export const changePasswordInputSchema = z
  .object({
    where: idInputSchema,
    data: changePasswordDataInputSchema,
  })
  .strict()
  .meta({ id: "ChangePasswordInput" })

export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>
