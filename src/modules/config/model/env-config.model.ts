import { booleanFromUnknown, numberFromUnknown } from "@src/common/zod/coercions.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import { z } from "zod"

/** Shortest `JWT_SECRET` accepted — a shorter signing key is trivially brute-forced. */
export const JWT_SECRET_MIN_LENGTH = 16

/** `DATABASE_POOL_MAX` bounds and the pool size used when the variable is unset. */
export const DATABASE_POOL_MAX_MIN = 1
export const DATABASE_POOL_MAX_MAX = 200
export const DATABASE_POOL_MAX_DEFAULT = 10
export const DATABASE_CONNECT_TIMEOUT_MS_DEFAULT = 5_000
export const DATABASE_STATEMENT_TIMEOUT_MS_DEFAULT = 30_000

const port = numberFromUnknown.pipe(z.int().min(1).max(65_535))
const positiveInt = numberFromUnknown.pipe(z.int().positive().max(2_147_483_647))
const trustProxy = z
  .string()
  .default("")
  .transform((value) =>
    value
      .split(",")
      .map((entry) => entry.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.union([z.ipv4(), z.ipv6(), z.cidrv4(), z.cidrv6()])))

/**
 * Runtime schema for process environment variables.
 *
 * All values arrive as strings from `process.env`; coercions live in the schema so callers
 * receive typed numbers/booleans after {@link validateEnv}.
 */
export const envConfigSchema = z
  .object({
    SWAGGER_DOCS_PATH: z.string(),
    SWAGGER_PATH: z.string(),
    SWAGGER_TITLE: z.string(),
    SWAGGER_DESCRIPTION: z.string(),
    CORS_ORIGINS: z.string(),
    SERVER_PORT: port,
    TRUST_PROXY: trustProxy,
    JWT_SECRET: z.string().min(JWT_SECRET_MIN_LENGTH),
    JWT_ACCESS_EXPIRE: positiveInt,
    JWT_REFRESH_EXPIRE: positiveInt,
    DATABASE_CONNECTION_URL: z.string(),
    SERVER_ADDRESS: z.string(),
    DATABASE_NAME: z.string(),
    DATABASE_USERNAME: z.string(),
    DATABASE_PASSWORD: z.string(),
    DATABASE_PORT: z
      .string()
      .refine((value) => /^\d+$/.test(value) && port.safeParse(value).success),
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
    DATABASE_CONNECT_TIMEOUT_MS: positiveInt.default(DATABASE_CONNECT_TIMEOUT_MS_DEFAULT),
    DATABASE_STATEMENT_TIMEOUT_MS: positiveInt.default(DATABASE_STATEMENT_TIMEOUT_MS_DEFAULT),
    NODE_ENV: z.enum(EnvType),
    SEED_ON_BOOT: booleanFromUnknown,
    SUPER_USER_USERNAME: z.string(),
    SUPER_USER_NAME: z.string(),
    SUPER_USER_PASSWORD: z.string(),
    MEMBER_USER_USERNAME: z.string(),
    MEMBER_USER_NAME: z.string(),
    MEMBER_USER_PASSWORD: z.string(),
    PASSWORD_HASH_MEMORY_COST: positiveInt.pipe(z.number().min(8).max(1_048_576)),
    PASSWORD_HASH_TIME_COST: positiveInt.pipe(z.number().max(32)),
    PASSWORD_HASH_PARALLELISM: positiveInt.pipe(z.number().max(16)),
    THROTTLE_TTL_MS: positiveInt,
    THROTTLE_LIMIT: positiveInt,
  })
  .refine((config) => config.PASSWORD_HASH_MEMORY_COST >= 8 * config.PASSWORD_HASH_PARALLELISM, {
    path: ["PASSWORD_HASH_MEMORY_COST"],
    message: "Must be at least eight times PASSWORD_HASH_PARALLELISM",
  })

export type EnvConfigModel = z.infer<typeof envConfigSchema>
