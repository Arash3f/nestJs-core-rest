import { applyDecorators } from "@nestjs/common"
import { ApiResponse } from "@nestjs/swagger"
import type { AppErrorDescriptor } from "@src/app.exception.js"
import { appExceptionResponseSchema } from "@src/common/dto/error-response.dto.js"

/**
 * Documents a single error body per response, with named examples for each domain error.
 *
 * This utility function takes an array of application error descriptors, groups them
 * by their HTTP status codes, and generates a single `ApiResponse` decorator for
 * each unique status code. This prevents duplicate status code entries in Swagger
 * documentation while still documenting all possible errors.
 *
 * @param errors - Array of application error descriptors to document
 * @returns A combined decorator that applies all generated ApiResponse decorators
 *
 */
export function apiErrorResponses(errors: AppErrorDescriptor[]) {
  // Group errors by status code
  const groupedErrors = errors.reduce(
    (acc, error) => {
      if (!acc[error.statusCode]) {
        acc[error.statusCode] = []
      }
      acc[error.statusCode].push(error)
      return acc
    },
    {} as Record<number, AppErrorDescriptor[]>,
  )

  const decorators = Object.entries(groupedErrors).map(([status, errorGroup]) =>
    ApiResponse({
      status: Number(status),
      standardSchema: appExceptionResponseSchema,
      examples: Object.fromEntries(
        errorGroup.map(({ module, code, statusCode, message, persianTranslation }) => {
          const errorCode = `${module}.${code}`
          return [
            errorCode,
            {
              summary: message,
              value: {
                statusCode,
                message,
                persianTranslation,
                code,
                errorCode,
                module,
                timestamp: "2026-01-01T00:00:00.000Z",
                path: "/example",
              },
            },
          ]
        }),
      ),
    }),
  )

  return applyDecorators(...decorators)
}
