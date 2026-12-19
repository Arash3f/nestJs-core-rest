import { z } from "zod"

export const loginOutputSchema = z
  .object({
    accessToken: z.jwt(),
    refreshToken: z.jwt(),
  })
  .meta({ id: "LoginOutput" })

export type LoginOutput = z.infer<typeof loginOutputSchema>
