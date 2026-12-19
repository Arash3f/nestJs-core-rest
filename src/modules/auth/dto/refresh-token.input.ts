import { z } from "zod"

export const refreshTokenInputSchema = z
  .object({
    refreshToken: z.jwt(),
  })
  .strict()
  .meta({ id: "RefreshTokenInput" })

export type RefreshTokenInput = z.infer<typeof refreshTokenInputSchema>
