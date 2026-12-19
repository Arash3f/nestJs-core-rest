import { z } from "zod"

export const idInputSchema = z
  .object({
    id: z.uuid(),
  })
  .strict()
  .meta({ id: "IdInput" })

export type IdInput = z.infer<typeof idInputSchema>
