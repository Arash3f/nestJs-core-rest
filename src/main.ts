import { NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import { AppModule } from "@src/app.module.js"
import { configureApp } from "@src/app.setup.js"
import { FileConsoleLogger } from "@src/common/logger/file-console.logger.js"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import { createNestAppOptions } from "@src/nest-app.options.js"
import type { IncomingMessage, ServerResponse } from "http"

/**
 * Bundler Hot Module Replacement (HMR) contract for Node.js bundles (Rspack / webpack).
 *
 * @remarks
 * When HMR is enabled, the bundler injects a `module.hot` object that can:
 * - accept updated modules without restarting the process
 * - run cleanup logic before replacing the current module
 *
 * `dispose` may receive a mutable `data` bag; stashing `closePromise` there lets the next
 * bootstrap await a full shutdown before rebinding the port (avoids `EADDRINUSE`).
 */
interface HotModuleData {
  closePromise?: Promise<void>
}

interface HotModule {
  hot?: {
    accept: () => void
    dispose: (callback: (data: HotModuleData) => void) => void
    data?: HotModuleData
  }
}

/**
 * Resolves the bundler-injected `module.hot` bag when present.
 *
 * Plain Node ESM has no `module` binding, so a bare `module.hot` reference throws at boot
 * outside Rspack/webpack HMR. The HMR runtime attaches `module` on `globalThis`.
 */
function getHotModule(): HotModule | undefined {
  const candidate = (globalThis as typeof globalThis & { module?: HotModule }).module
  return candidate?.hot ? candidate : undefined
}

/**
 * Serializes native `BigInt` values as JSON numbers.
 *
 * @remarks
 * `JSON.stringify` throws on `bigint` by default, and Prisma returns `bigint` for `BigInt`
 * columns — without this patch the first such column in a response turns into a 500.
 * Values above `Number.MAX_SAFE_INTEGER` lose precision; return a string from the service for
 * columns that can grow that large.
 */
function installBigIntJsonSerializer() {
  const prototype = BigInt.prototype as unknown as { toJSON: () => number }
  prototype.toJSON = function (this: bigint) {
    return Number(this)
  }
}

/**
 * main function for run app
 * @returns App
 */
async function bootstrap() {
  installBigIntJsonSerializer()

  const hotModule = getHotModule()

  if (hotModule?.hot?.data?.closePromise) {
    await hotModule.hot.data.closePromise
  }

  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    createNestAppOptions({
      forceCloseConnections: Boolean(hotModule?.hot),
    }),
  )
  const configService = app.get(EnvConfigService)

  const fileLogger = setupLogger(app, configService)
  configureApp(app, fileLogger)
  setupSwagger(app, configService)
  app.enableShutdownHooks()
  app.flushLogs()

  await app.listen(configService.serverPort, configService.serverAddress)

  /**
   * HMR support (development only, Rspack hot-poll).
   */
  if (hotModule?.hot) {
    hotModule.hot.accept()
    hotModule.hot.dispose((data) => {
      data.closePromise = app.close()
    })
  }

  return app
}

/**
 * Installs the file-backed logger with levels based on the runtime environment.
 *
 * @param app - NestJS application instance.
 * @param configService - Configuration provider.
 *
 * @returns The file-backed logger instance (also used for the dev request/response dump).
 *
 * @remarks
 * - Development: enables detailed logs.
 * - Other environments: restricts output to warnings/errors.
 * - Every line is mirrored to `logs/app-YYYY-MM-DD.log`; errors that are not routine auth or
 *   scanner noise also go to `logs/app-YYYY-MM-DD.unnatural-errors.log`.
 */
function setupLogger(
  app: NestExpressApplication,
  configService: EnvConfigService,
): FileConsoleLogger {
  const fileLogger = new FileConsoleLogger(
    configService.nodeEnv === EnvType.Development
      ? ["log", "debug", "error", "verbose", "warn"]
      : ["error", "warn"],
    { swaggerPath: configService.swaggerPath },
  )
  app.useLogger(fileLogger)
  return fileLogger
}

/**
 * Configures Swagger (OpenAPI) for the application.
 *
 * @param app - NestJS application instance.
 * @param configService - Configuration provider.
 *
 * @remarks
 * Exposes (outside production only):
 * - Swagger UI at `configService.swaggerPath`
 * - Raw OpenAPI JSON at `/{configService.swaggerDocsPath}`
 *
 * @returns The generated OpenAPI document.
 */
function setupSwagger(app: NestExpressApplication, configService: EnvConfigService) {
  if (configService.nodeEnv === EnvType.Production) {
    return undefined
  }

  const config = new DocumentBuilder()
    .setTitle(configService.swaggerTitle)
    .setDescription(configService.swaggerDescription)
    .setVersion("1.0")
    .addBearerAuth()
    .build()

  const document = SwaggerModule.createDocument(app, config)

  SwaggerModule.setup(configService.swaggerPath, app, document)

  app.use(`/${configService.swaggerDocsPath}`, (_req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Content-Type", "application/json")
    res.end(JSON.stringify(document))
  })

  return document
}

void bootstrap()
