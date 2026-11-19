import { ToBoolean, ToNumber } from "@src/modules/config/transforms.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from "class-validator"

/** Shortest `JWT_SECRET` accepted — a shorter signing key is trivially brute-forced. */
export const JWT_SECRET_MIN_LENGTH = 16

/** `DATABASE_POOL_MAX` bounds and the pool size used when the variable is unset. */
export const DATABASE_POOL_MAX_MIN = 1
export const DATABASE_POOL_MAX_MAX = 200
export const DATABASE_POOL_MAX_DEFAULT = 10

export class EnvConfigModel {
  @IsString()
  SWAGGER_DOCS_PATH: string

  @IsString()
  SWAGGER_PATH: string

  @IsString()
  SWAGGER_TITLE: string

  @IsString()
  SWAGGER_DESCRIPTION: string

  @IsString()
  CORS_ORIGINS: string

  @IsNumber()
  @ToNumber()
  SERVER_PORT: number

  @IsString()
  @MinLength(JWT_SECRET_MIN_LENGTH)
  JWT_SECRET: string

  @IsNumber()
  @ToNumber()
  JWT_ACCESS_EXPIRE: number

  @IsNumber()
  @ToNumber()
  JWT_REFRESH_EXPIRE: number

  @IsString()
  DATABASE_CONNECTION_URL: string

  @IsString()
  SERVER_ADDRESS: string

  @IsString()
  DATABASE_NAME: string

  @IsString()
  DATABASE_USERNAME: string

  @IsString()
  DATABASE_PASSWORD: string

  @IsString()
  DATABASE_PORT: string

  @IsString()
  DATABASE_HOST: string

  /**
   * Upper bound of the `pg` connection pool. Optional — `EnvConfigService.databaseConfig` falls
   * back to `DATABASE_POOL_MAX_DEFAULT`; keep instances x pool below the server's `max_connections`.
   */
  @IsOptional()
  @IsInt()
  @Min(DATABASE_POOL_MAX_MIN)
  @Max(DATABASE_POOL_MAX_MAX)
  @ToNumber()
  DATABASE_POOL_MAX?: number

  @IsEnum(EnvType)
  NODE_ENV: EnvType

  @IsBoolean()
  @ToBoolean()
  SEED_ON_BOOT: boolean

  @IsString()
  SUPER_USER_USERNAME: string

  @IsString()
  SUPER_USER_NAME: string

  @IsString()
  SUPER_USER_PASSWORD: string

  @IsString()
  MEMBER_USER_USERNAME: string

  @IsString()
  MEMBER_USER_NAME: string

  @IsString()
  MEMBER_USER_PASSWORD: string

  @IsNumber()
  @ToNumber()
  PASSWORD_HASH_MEMORY_COST: number

  @IsNumber()
  @ToNumber()
  PASSWORD_HASH_TIME_COST: number

  @IsNumber()
  @ToNumber()
  PASSWORD_HASH_PARALLELISM: number

  @IsNumber()
  @ToNumber()
  THROTTLE_TTL_MS: number

  @IsNumber()
  @ToNumber()
  THROTTLE_LIMIT: number
}
