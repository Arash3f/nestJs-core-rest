import { type UserModel, userModelSchema } from "@src/modules/user/model/user.model.js"
import { z } from "zod"

export const readUserOutputSchema = z
  .object({
    count: z.number(),
    data: z.array(userModelSchema),
  })
  .meta({ id: "ReadUserOutput" })

export type ReadUserOutput = Omit<z.infer<typeof readUserOutputSchema>, "data"> & {
  data: UserModel[]
}
