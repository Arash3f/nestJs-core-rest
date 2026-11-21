import { z } from "zod"

export const healthOutputSchema = z.object({
  status: z.string(),
  database: z.string(),
  timestamp: z.string(),
})

export type HealthOutput = z.infer<typeof healthOutputSchema>
