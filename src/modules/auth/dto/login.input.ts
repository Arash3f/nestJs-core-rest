import { z } from "zod"

export const loginInputSchema = z
  .object({
    username: z.string(),
    password: z.string(),
  })
  .strict()

export type LoginInput = z.infer<typeof loginInputSchema>
