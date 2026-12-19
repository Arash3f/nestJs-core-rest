import { NestFactory } from "@nestjs/core"
import type { NestExpressApplication } from "@nestjs/platform-express"
import { configureApp } from "@src/app.setup.js"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { PrismaService } from "@src/modules/prisma/prisma.service.js"
import { createNestAppOptions } from "@src/nest-app.options.js"

import { createTestDatabase } from "./test-database.js"

/** Boots an HTTP app on a loopback ephemeral port with a database owned by this suite. */
export async function createE2eApp({ throttleLimit }: { throttleLimit?: number } = {}) {
  const database = await createTestDatabase()
  const env = {
    DATABASE_CONNECTION_URL: database.url.href,
    DATABASE_NAME: database.url.pathname.slice(1),
    OBSERVE_APP_KEY: "",
    OBSERVE_APP_SECRET: "",
    SEED_ON_BOOT: "false",
    THROTTLE_LIMIT: String(throttleLimit ?? 1_000),
  }
  const previous = Object.entries(env).map(([key]) => [key, process.env[key]] as const)
  let app: NestExpressApplication | undefined

  async function close() {
    try {
      await app?.close()
    } finally {
      for (const [key, value] of previous) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      await database.close()
    }
  }

  try {
    Object.assign(process.env, env)
    // ConfigModule validates environment values when AppModule is loaded.
    const { AppModule } = await import("@src/app.module.js")
    app = await NestFactory.create<NestExpressApplication>(
      AppModule,
      createNestAppOptions({
        logger: ["error"],
        abortOnError: false,
        forceCloseConnections: true,
      }),
    )
    const apiConfig = app.get(EnvConfigService)
    const prisma = app.get(PrismaService)
    configureApp(app)
    await app.listen(0, "127.0.0.1")

    return {
      app,
      baseUrl: await app.getUrl(),
      apiConfig,
      prisma,
      resetDatabase: () => database.reset(prisma),
      withDatabaseUnavailable: database.withConnectionsDisabled,
      close,
    }
  } catch (error) {
    try {
      await close()
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], "E2E app setup and cleanup failed", {
        cause: cleanupError,
      })
    }
    throw error
  }
}

export type E2eContext = Awaited<ReturnType<typeof createE2eApp>>
