import { Logger, ValidationPipe } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { JwtService } from "@nestjs/jwt"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { CoreExceptionFilter } from "@src/common/filters/core-exception.filter.js"
import { TokenGuard } from "@src/common/guards/token.guard.js"
import { LoggingInterceptor } from "@src/common/interceptors/logging.interceptor.js"
import { ResponseWhitelistInterceptor } from "@src/common/interceptors/response-whitelist.interceptor.js"
import type { FileConsoleLogger } from "@src/common/logger/file-console.logger.js"
import { NulCharacterPipe } from "@src/common/pipes/nul-character.pipe.js"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import helmet from "helmet"

/** Largest JSON / urlencoded request body accepted (Express defaults to 100kb). */
const REQUEST_BODY_LIMIT = "10mb"

/**
 * Applies every global the HTTP app runs with — security headers, body parsers, pipes, the
 * exception filter, the token guard, interceptors, CORS and proxy trust.
 *
 * Shared by `main.ts` and the e2e bootstrap (`createE2eApp`), so the app under test can never
 * drift from the one in production. Logger, Swagger and `listen` stay with each caller.
 *
 * The app must be created with `bodyParser: false`, since the parsers are registered here with
 * {@link REQUEST_BODY_LIMIT}.
 *
 * @param app - The Nest Express application, not yet listening
 * @param fileLogger - File logger for the dev-only request/response dump; omit it to skip that dump
 *
 * @example
 * ```ts
 * const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false })
 * configureApp(app, fileLogger)
 * await app.listen(port)
 * ```
 */
export function configureApp(app: NestExpressApplication, fileLogger?: FileConsoleLogger): void {
  const configService = app.get(EnvConfigService)

  setupSecurityHeaders(app)
  app.useBodyParser("json", { limit: REQUEST_BODY_LIMIT })
  app.useBodyParser("urlencoded", { extended: true, limit: REQUEST_BODY_LIMIT })
  setupGlobalPipesAndFilters(app, configService)
  app.useGlobalGuards(new TokenGuard(app.get(JwtService)))
  if (fileLogger && configService.nodeEnv === EnvType.Development) {
    app.useGlobalInterceptors(new LoggingInterceptor(fileLogger))
  }
  // Registered after `LoggingInterceptor`: Nest runs response pipes in reverse registration order,
  // so the log records the pruned body the client actually receives.
  app.useGlobalInterceptors(new ResponseWhitelistInterceptor(app.get(Reflector)))
  setupCors(app, configService)

  /**
   * Trust the first proxy hop, so `req.ip` and related fields resolve correctly behind a
   * reverse proxy (e.g. Nginx).
   */
  app.set("trust proxy", 1)
}

/**
 * Sets the standard security response headers (HSTS, `X-Content-Type-Options`, frame
 * protection, ...) via `helmet`.
 *
 * @param app - NestJS application instance.
 *
 * @remarks
 * - The Content-Security-Policy is disabled: the API returns JSON, and the one HTML page it
 *   serves (Swagger UI) relies on inline scripts.
 * - `Cross-Origin-Resource-Policy` is `cross-origin` so a frontend on another origin can still
 *   load responses directly (e.g. file downloads).
 */
function setupSecurityHeaders(app: NestExpressApplication) {
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  )
}

/**
 * Registers the global exception filter and the global pipes.
 *
 * @param app - NestJS application instance.
 * @param configService - Configuration provider.
 *
 * @remarks
 * - `CoreExceptionFilter` normalizes every thrown error into one response shape.
 * - `NulCharacterPipe` runs first and refuses any body/query/param holding a NUL character,
 *   which Postgres cannot store (it would otherwise surface as a 500).
 * - `transform: true` converts input payloads to DTO instances/types.
 * - `whitelist` + `forbidNonWhitelisted` reject properties the DTO does not declare.
 */
function setupGlobalPipesAndFilters(app: NestExpressApplication, configService: EnvConfigService) {
  app.useGlobalFilters(new CoreExceptionFilter(configService))
  app.useGlobalPipes(
    new NulCharacterPipe(),
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  )
}

/**
 * Enables Cross-Origin Resource Sharing (CORS).
 *
 * @param app - NestJS application instance.
 * @param configService - Configuration provider.
 *
 * @remarks
 * `CORS_ORIGINS=*` allows every origin (without credentials) — a warning is logged in
 * production, where the list of frontend origins should be configured instead.
 */
function setupCors(app: NestExpressApplication, configService: EnvConfigService) {
  const origins = configService.corsOrigins

  if (origins.length === 1 && origins[0] === "*") {
    if (configService.nodeEnv === EnvType.Production) {
      Logger.warn("CORS_ORIGINS is `*`: every origin is allowed", "Bootstrap")
    }
    app.enableCors()
    return
  }

  app.enableCors({ origin: origins, credentials: true })
}
