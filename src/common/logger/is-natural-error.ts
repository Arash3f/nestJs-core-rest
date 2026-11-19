import { ModuleNames } from "@src/common/constants.js"

/**
 * Shape of the HTTP error payload logged by `CoreExceptionFilter`.
 */
export type LoggedErrorBody = {
  path?: string
  module?: string
  statusCode?: number
  message?: string
}

/**
 * Returns whether a logged error is routine noise (auth failures, scanners)
 * rather than something worth flagging in the unnatural-errors file.
 *
 * @param message - Value passed to `Logger.error` / `FileConsoleLogger.error`.
 * @param swaggerPath - Path prefix of the Swagger UI (`SWAGGER_PATH`); 404s under it are scanner noise.
 *
 * @returns `true` when the error should stay only in the main app log.
 *
 * @remarks
 * Treated as **natural** (excluded from the unnatural file):
 * - `AuthModule` + HTTP 401 (not authorized / bad refresh token)
 * - 404 on `/` (root probes)
 * - 404 under the Swagger path (scanners)
 *
 * Everything else (validation 400s, 500s, unstructured errors) is **unnatural**.
 *
 * @example
 * ```ts
 * isNaturalError({ module: "AuthModule", statusCode: 401, path: "/user/me" }) // true
 * isNaturalError({ module: "AppModule", statusCode: 400, path: "/user/createUser" }) // false
 * ```
 */
export function isNaturalError(message: unknown, swaggerPath = "api_docs"): boolean {
  if (!isLoggedErrorBody(message)) {
    return false
  }

  const path = normalizePath(message.path)
  const statusCode = message.statusCode
  const text = typeof message.message === "string" ? message.message : ""
  const swaggerPrefix = `/${swaggerPath.replace(/^\/+/, "")}`

  if (message.module === ModuleNames.AuthModule && statusCode === 401) {
    return true
  }

  if (statusCode === 404 && (path === "/" || text === "Cannot GET /")) {
    return true
  }

  if (statusCode === 404 && (path.startsWith(swaggerPrefix) || text.includes(swaggerPrefix))) {
    return true
  }

  return false
}

/**
 * Narrows unknown log payloads to a structured HTTP error body.
 *
 * @param message - Value passed to the logger.
 *
 * @returns `true` when `path` / `statusCode` / `module` look like an error response.
 */
function isLoggedErrorBody(message: unknown): message is LoggedErrorBody {
  if (message === null || typeof message !== "object") {
    return false
  }

  const body = message as LoggedErrorBody
  return (
    typeof body.path === "string" ||
    typeof body.statusCode === "number" ||
    typeof body.module === "string"
  )
}

/**
 * Normalizes a request path for scanner / root-probe matching.
 *
 * @param path - Raw path from the error body (may include query string).
 *
 * @returns Path without query string, or `""` when missing.
 */
function normalizePath(path: string | undefined): string {
  if (!path) {
    return ""
  }

  const withoutQuery = path.split("?")[0] ?? path
  return withoutQuery.length > 0 ? withoutQuery : "/"
}
