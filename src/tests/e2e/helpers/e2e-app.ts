import type { INestApplication } from "@nestjs/common"
import { NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { AppModule } from "@src/app.module.js"
import { configureApp } from "@src/app.setup.js"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { PrismaService } from "@src/modules/prisma/prisma.service.js"
import { createNestAppOptions } from "@src/nest-app.options.js"

/**
 * Bag of objects an e2e spec needs after the application is bootstrapped.
 */
export interface E2eContext {
  app: INestApplication
  prisma: PrismaService
  apiConfig: EnvConfigService
}

/**
 * Boots the full `AppModule` over HTTP for e2e tests, wiring the same globals as `src/main.ts`
 * through the shared {@link configureApp} (security headers, NUL + validation pipes, exception
 * filter, token guard, response whitelist, CORS) so the running app behaves identically to
 * production.
 *
 * Without the global `TokenGuard`, the non-blocking JWT decoding that populates `req.user`
 * would never run and every guarded route would reject as unauthorized.
 *
 * The app listens on `EnvConfigService.serverPort`; because every spec binds
 * that single port, the e2e suite must run serially.
 *
 * @returns An object containing:
 * - `app`       - the started Nest application (close it in `afterAll`)
 * - `prisma`    - the shared `PrismaService` for seeding/asserting
 * - `apiConfig` - the typed env-config service
 *
 * @example
 * ```ts
 * const ctx = await createE2eApp()
 * api.setApiConfig(ctx.apiConfig)
 * api.setPrismaClient(ctx.prisma)
 * ```
 */
export async function createE2eApp(): Promise<E2eContext> {
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    // `abortOnError: false` keeps the real DI/bootstrap error instead of `process.abort()`
    // (exit 134), which hides the stack under Vitest workers.
    createNestAppOptions({ logger: ["error"], abortOnError: false }),
  )

  const apiConfig = app.get(EnvConfigService)
  const prisma = app.get(PrismaService)

  configureApp(app)
  app.enableShutdownHooks()
  await app.listen(apiConfig.serverPort, apiConfig.serverAddress)

  return { app, prisma, apiConfig }
}
