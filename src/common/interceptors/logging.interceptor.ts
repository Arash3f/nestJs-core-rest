import type { CallHandler, ExecutionContext, NestInterceptor } from "@nestjs/common"
import { Injectable } from "@nestjs/common"
import type { FileConsoleLogger } from "@src/common/logger/file-console.logger.js"
import { sanitizeForLog } from "@src/common/logger/sanitize-for-log.js"
import type { AuthenticatedRequest } from "@src/common/types/request.type.js"
import type { Response } from "express"
import type { Observable } from "rxjs"
import { tap } from "rxjs"

/**
 * Writes each HTTP request body (input) and successful response body (output) to the log file only.
 *
 * @remarks
 * Does not print to the terminal. Sensitive fields are redacted ({@link sanitizeForLog}).
 * Failed requests are not logged here — `CoreExceptionFilter` already logs errors
 * together with the sanitized request input.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  /**
   * @param fileLogger - Shared file logger used for disk-only HTTP dumps.
   */
  constructor(private readonly fileLogger: FileConsoleLogger) {}

  /**
   * Intercepts the HTTP round-trip and writes sanitized input/output to the log file.
   *
   * @param context - Nest execution context (HTTP request/response).
   * @param next - Downstream handler chain.
   *
   * @returns Observable of the handler result (unchanged).
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") {
      return next.handle()
    }

    const http = context.switchToHttp()
    const req = http.getRequest<AuthenticatedRequest>()
    const res = http.getResponse<Response>()
    const started = Date.now()

    this.fileLogger.logToFile(
      "HTTP",
      {
        phase: "request",
        method: req.method,
        url: req.originalUrl ?? req.url,
        userId: req.user?.id,
        body: sanitizeForLog(req.body),
      },
      LoggingInterceptor.name,
    )

    return next.handle().pipe(
      tap((data) => {
        this.fileLogger.logToFile(
          "HTTP",
          {
            phase: "response",
            method: req.method,
            url: req.originalUrl ?? req.url,
            statusCode: res.statusCode,
            durationMs: Date.now() - started,
            body: sanitizeForLog(data),
          },
          LoggingInterceptor.name,
        )
      }),
    )
  }
}
