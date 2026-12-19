import { z } from "zod"

export const healthOutputSchema = z
  .object({
    status: z.string(),
    database: z.string(),
    timestamp: z.string(),
  })
  .meta({ id: "HealthOutput" })

export type HealthOutput = z.infer<typeof healthOutputSchema>
