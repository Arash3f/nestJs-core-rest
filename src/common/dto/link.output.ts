import { z } from "zod"

export const linkOutputSchema = z.object({
  url: z.string(),
})

export type LinkOutput = z.infer<typeof linkOutputSchema>
