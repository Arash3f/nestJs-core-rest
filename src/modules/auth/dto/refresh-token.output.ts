import { z } from "zod"

export const refreshTokenOutputSchema = z.object({
  accessToken: z.jwt(),
  refreshToken: z.jwt(),
})

export type RefreshTokenOutput = z.infer<typeof refreshTokenOutputSchema>
