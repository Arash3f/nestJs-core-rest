import { z } from "zod"

export const successOutputSchema = z
  .object({
    success: z.boolean(),
  })
  .meta({ id: "SuccessOutput" })

export type SuccessOutput = z.infer<typeof successOutputSchema>
