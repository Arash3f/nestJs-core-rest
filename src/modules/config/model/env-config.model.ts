import { booleanFromUnknown, numberFromUnknown } from "@src/common/zod/coercions.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import { z } from "zod"

/** Shortest `JWT_SECRET` accepted — a shorter signing key is trivially brute-forced. */
export const JWT_SECRET_MIN_LENGTH = 16

/** `DATABASE_POOL_MAX` bounds and the pool size used when the variable is unset. */
export const DATABASE_POOL_MAX_MIN = 1
export const DATABASE_POOL_MAX_MAX = 200
export const DATABASE_POOL_MAX_DEFAULT = 10

/**
 * Runtime schema for process environment variables.
 *
 * All values arrive as strings from `process.env`; coercions live in the schema so callers
 * receive typed numbers/booleans after {@link validateEnv}.
 */
export const envConfigSchema = z.object({
  SWAGGER_DOCS_PATH: z.string(),
  SWAGGER_PATH: z.string(),
  SWAGGER_TITLE: z.string(),
  SWAGGER_DESCRIPTION: z.string(),
  CORS_ORIGINS: z.string(),
  SERVER_PORT: numberFromUnknown,
  JWT_SECRET: z.string().min(JWT_SECRET_MIN_LENGTH),
  JWT_ACCESS_EXPIRE: numberFromUnknown,
  JWT_REFRESH_EXPIRE: numberFromUnknown,
  DATABASE_CONNECTION_URL: z.string(),
  SERVER_ADDRESS: z.string(),
  DATABASE_NAME: z.string(),
  DATABASE_USERNAME: z.string(),
  DATABASE_PASSWORD: z.string(),
  DATABASE_PORT: z.string(),
  DATABASE_HOST: z.string(),
  /**
   * Upper bound of the `pg` connection pool. Optional — `EnvConfigService.databaseConfig` falls
   * back to `DATABASE_POOL_MAX_DEFAULT`; keep instances x pool below the server's `max_connections`.
   */
  DATABASE_POOL_MAX: z.preprocess((value: unknown): unknown => {
    if (value === undefined || value === null || value === "") return undefined
    if (typeof value === "number") return value
    if (typeof value !== "string") return value
    const parsed = Number(value)
    return Number.isNaN(parsed) ? value : parsed
  }, z.number().int().min(DATABASE_POOL_MAX_MIN).max(DATABASE_POOL_MAX_MAX).optional()),
  NODE_ENV: z.enum(EnvType),
  SEED_ON_BOOT: booleanFromUnknown,
  SUPER_USER_USERNAME: z.string(),
  SUPER_USER_NAME: z.string(),
  SUPER_USER_PASSWORD: z.string(),
  MEMBER_USER_USERNAME: z.string(),
  MEMBER_USER_NAME: z.string(),
  MEMBER_USER_PASSWORD: z.string(),
  PASSWORD_HASH_MEMORY_COST: numberFromUnknown,
  PASSWORD_HASH_TIME_COST: numberFromUnknown,
  PASSWORD_HASH_PARALLELISM: numberFromUnknown,
  THROTTLE_TTL_MS: numberFromUnknown,
  THROTTLE_LIMIT: numberFromUnknown,
})

export type EnvConfigModel = z.infer<typeof envConfigSchema>
