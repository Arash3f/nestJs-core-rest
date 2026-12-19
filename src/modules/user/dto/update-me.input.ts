import { z } from "zod"

export const updateMeInputSchema = z
  .object({
    name: z.string().optional(),
    username: z.string().optional(),
  })
  .strict()
  .meta({ id: "UpdateMeInput" })

export type UpdateMeInput = z.infer<typeof updateMeInputSchema>
