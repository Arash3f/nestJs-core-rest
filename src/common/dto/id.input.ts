import { z } from "zod"

export const idInputSchema = z
  .object({
    id: z.uuid(),
  })
  .strict()

export type IdInput = z.infer<typeof idInputSchema>
