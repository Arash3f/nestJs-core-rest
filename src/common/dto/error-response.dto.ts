import { ModuleNames } from "@src/common/constants.js"
import { z } from "zod"

/**
 * Shape of domain / HTTP error bodies returned by {@link CoreExceptionFilter}.
 * Used for OpenAPI documentation of error responses.
 */
export const appExceptionResponseSchema = z
  .object({
    statusCode: z.number(),
    message: z.string(),
    persianTranslation: z.string(),
    developerMessage: z.string().optional(),
    code: z.number(),
    errorCode: z.string().optional(),
    module: z.enum(ModuleNames),
    timestamp: z.string(),
    path: z.string(),
  })
  .meta({ id: "AppExceptionResponseDto" })

export type AppExceptionResponseDto = z.infer<typeof appExceptionResponseSchema>
