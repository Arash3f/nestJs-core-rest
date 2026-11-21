import { userModelSchema } from "@src/modules/user/model/user.model.js"
import { z } from "zod"

export const readUserOutputSchema = z.object({
  count: z.number(),
  data: z.array(userModelSchema),
})

export type ReadUserOutput = z.infer<typeof readUserOutputSchema>
