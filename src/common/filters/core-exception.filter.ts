import type { ArgumentsHost, ExceptionFilter } from "@nestjs/common"
import { Catch, HttpException, HttpStatus, Logger } from "@nestjs/common"
import { AppException } from "@src/app.exception.js"
import { ModuleNames } from "@src/common/constants.js"
import type {
  ErrorResponseBody,
  HttpExceptionResponseBody,
} from "@src/common/filters/core-exception.type.js"
import { sanitizeForLog } from "@src/common/logger/sanitize-for-log.js"
import type { AuthenticatedRequest } from "@src/common/types/request.type.js"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import type { Request, Response } from "express"

/**
 * Global exception filter that catches all unhandled exceptions and transforms them
 * into a standardized error response format.
 *
 * @description
 * This filter serves as the last line of defense for exception handling in the application.
 * It catches any exception that hasn't been handled by other filters or guards, and
 * transforms it into a consistent `ErrorResponseBody` format.
 *
 * Key features:
 * - Handles `AppException` (business logic errors)
 * - Handles NestJS `HttpException` (HTTP-specific errors)
 * - Handles generic JavaScript `Error` objects
 * - Sanitizes error details in production environment
 * - Logs errors with context in non-production environments
 * - Provides Persian translations for domain exceptions
 *
 * @decorator `@Catch()` - Catches all exceptions (no specific type)
 *
 * @example
 * Register as global filter:
 * ```ts
 * // main.ts
 * import { CoreExceptionFilter } from './filters/core-exception.filter';
 *
 * async function bootstrap() {
 *   const app = await NestFactory.create(AppModule);
 *   app.useGlobalFilters(app.get(CoreExceptionFilter));
 *   await app.listen(3000);
 * }
 * ```
 *
 * @example
 * Throwing AppException (handled by this filter):
 * ```ts
 * // Preferred: pass a predefined AppErrorDescriptor from the module's constants/errors.ts
 * throw new AppException(AuthErrors.UserIsNotAuthorized);
 *
 * // The descriptor shape it carries:
 * // {
 * //   message: 'User not found',
 * //   persianTranslation: 'کاربر یافت نشد',
 * //   statusCode: HttpStatus.NOT_FOUND,
 * //   code: 1001,
 * //   module: ModuleNames.AuthModule,
 * // }
 * ```
 *
 * @example
 * Throwing NestJS HttpException (handled by this filter):
 * ```ts
 * throw new BadRequestException(['email is invalid', 'password too weak']);
 * // Transforms array messages into comma-separated string
 * ```
 *
 * @remarks
 * **Error Response Structure:**
 * - Successfully processed exceptions (AppException, HttpException) preserve their
 *   specific status codes and messages
 * - Unknown exceptions are converted to 500 Internal Server Error
 * - In production (`NodeEnv.Production`), debug information is automatically stripped
 *
 * **Logging Behavior:**
 * - Every environment: the full error body plus the request (method, user, redacted body) is logged
 * - Production: the response carries no debug info, and unhandled errors read "Internal server error"
 * - Development/Staging: full error details are returned
 *
 * @see {@link AppException} - Business logic exceptions
 */
@Catch()
export class CoreExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(CoreExceptionFilter.name)

  /**
   * Creates an instance of CoreExceptionFilter.
   *
   * @param env - Environment configuration service (used to check node environment)
   */
  constructor(private readonly env: EnvConfigService) {}

  /**
   * Main exception handling method called by NestJS when an exception occurs.
   *
   * @param exception - The caught exception (can be any type)
   * @param host - Arguments host providing access to HTTP context
   *
   * @remarks
   * **Exception Processing Priority:**
   * 1. AppException (most specific, business logic)
   * 2. HttpException (NestJS HTTP exceptions)
   * 3. Error (generic JavaScript errors)
   * 4. string (raw error messages)
   * 5. unknown (fallback for any other type)
   *
   * **Environment Behavior:**
   * - Every environment: logs the error body with the redacted request
   * - Production: Removes `debugError` and `developerMessage` fields
   * - Non-Production: Includes debug info in the response
   */
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()
    const request = ctx.getRequest<Request>()

    const errorBody: ErrorResponseBody = {
      path: request.originalUrl ?? request.url,
      code: 9999,
      module: ModuleNames.AppModule,
      message: "",
      persianTranslation: "",
      developerMessage: "",
      timestamp: new Date().toISOString(),
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    }

    /**
     * Whether the exception is an unexpected/unhandled one (generic Error, raw
     * string, or unknown value) as opposed to an intentional, user-facing error
     * (AppException / HttpException). Unhandled messages may leak internal details,
     * so they are replaced with a generic message in production (see below).
     */
    let isUnhandled = false

    /**
     * Handle AppException (business logic errors)
     * Preserves all custom fields: message, translation, code, module
     */
    if (exception instanceof AppException) {
      errorBody.message = exception.message
      errorBody.statusCode = exception.statusCode
      errorBody.persianTranslation = exception.persianTranslation
      errorBody.developerMessage = exception.developerMessage ?? ""
      errorBody.code = exception.code
      errorBody.module = exception.module
      errorBody.errorCode = `${exception.module}.${exception.code}`
    } else if (exception instanceof HttpException) {
      /**
       * Handle NestJS HttpException
       * Extracts status code and response body (supports string or object)
       * Converts validation error arrays to comma-separated strings
       * Forwards Nest 12 `errorCode` when present on the response object
       */
      errorBody.statusCode = exception.getStatus()

      const exceptionResponse = exception.getResponse()

      if (typeof exceptionResponse === "string") {
        errorBody.message = exceptionResponse
        errorBody.debugError = { message: exceptionResponse }
      } else {
        const responseBody = exceptionResponse as HttpExceptionResponseBody

        if (Array.isArray(responseBody.message)) {
          errorBody.message = responseBody.message.join(", ")
        } else if (typeof responseBody.message === "string") {
          errorBody.message = responseBody.message
        } else {
          errorBody.message = exception.message
        }

        if (typeof responseBody.errorCode === "string") {
          errorBody.errorCode = responseBody.errorCode
        }

        errorBody.debugError = responseBody
      }
    } else if (exception instanceof Error) {
      /**
       * Handle standard JavaScript Error
       * Captures error name, message, and stack trace
       */
      isUnhandled = true
      errorBody.message = exception.message
      errorBody.debugError = {
        name: exception.name,
        message: exception.message,
        stack: exception.stack,
      }
    } else if (typeof exception === "string") {
      /**
       * Handle string exceptions
       * Some libraries or code may throw raw strings
       */
      isUnhandled = true
      errorBody.message = exception
      errorBody.debugError = {
        name: "Error",
        message: exception,
      }
    } else {
      /**
       * Fallback for unknown exception types
       * Ensures the application never crashes
       */
      isUnhandled = true
      errorBody.message = "Internal server error"
      errorBody.debugError = {
        value: exception,
      }
    }

    /**
     * Logged in every environment, before the production sanitization below, so the log file
     * (and `*.unnatural-errors.log`, see `FileConsoleLogger`) keeps the full debug info and the
     * request that caused it. The request body is redacted and truncated — never sent to the client.
     */
    this.logger.error({
      ...errorBody,
      request: {
        method: request.method,
        userId: (request as AuthenticatedRequest).user?.id,
        body: sanitizeForLog(request.body),
      },
    })

    /**
     * Production environment sanitization
     * Removes sensitive debugging information
     */
    if (this.env.nodeEnv === EnvType.Production) {
      delete errorBody.debugError
      delete errorBody.developerMessage
      // Never leak the raw message of an unexpected error to the client in production.
      if (isUnhandled) {
        errorBody.message = "Internal server error"
      }
    }

    response.status(errorBody.statusCode).send({
      ...errorBody,
      statusCode: errorBody.statusCode,
    })
  }
}
