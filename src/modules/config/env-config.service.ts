import { Injectable } from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { Role } from "@prisma/client"
import type { EnvConfigModel } from "@src/modules/config/model/env-config.model.js"
import {
  DATABASE_CONNECT_TIMEOUT_MS_DEFAULT,
  DATABASE_POOL_MAX_DEFAULT,
  DATABASE_STATEMENT_TIMEOUT_MS_DEFAULT,
} from "@src/modules/config/model/env-config.model.js"
import type { ConfigDatabaseType, EnvType } from "@src/modules/config/types/config.type.js"
import type { CreateUserInput } from "@src/modules/user/dto/create-user.input.js"

@Injectable()
export class EnvConfigService {
  constructor(private configService: ConfigService<EnvConfigModel>) {}

  get DATABASE_CONNECTION_URL(): string {
    return this.configService.getOrThrow("DATABASE_CONNECTION_URL")
  }

  get swaggerDocsPath(): string {
    return this.configService.getOrThrow("SWAGGER_DOCS_PATH")
  }

  get swaggerPath(): string {
    return this.configService.getOrThrow("SWAGGER_PATH")
  }

  get swaggerTitle(): string {
    return this.configService.getOrThrow("SWAGGER_TITLE")
  }

  get swaggerDescription(): string {
    return this.configService.getOrThrow("SWAGGER_DESCRIPTION")
  }

  /**
   * Comma-separated list of allowed CORS origins. Use `*` to allow all origins.
   */
  get corsOrigins(): string[] {
    const raw: string = this.configService.getOrThrow("CORS_ORIGINS")
    return raw
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0)
  }

  get throttleTtlMs(): number {
    return this.configService.getOrThrow("THROTTLE_TTL_MS")
  }

  get trustedProxies(): string[] {
    return this.configService.get("TRUST_PROXY") ?? []
  }

  get throttleLimit(): number {
    return this.configService.getOrThrow("THROTTLE_LIMIT")
  }

  get serverPort(): number {
    return this.configService.getOrThrow("SERVER_PORT")
  }

  get jwtSecret(): string {
    return this.configService.getOrThrow("JWT_SECRET")
  }

  get jwtAccessExpire(): number {
    return this.configService.getOrThrow("JWT_ACCESS_EXPIRE")
  }

  get jwtRefreshExpire(): number {
    return this.configService.getOrThrow("JWT_REFRESH_EXPIRE")
  }

  get serverAddress(): string {
    return this.configService.getOrThrow("SERVER_ADDRESS")
  }

  get seedOnBoot(): boolean {
    return this.configService.getOrThrow("SEED_ON_BOOT")
  }

  get memoryCost(): number {
    return this.configService.getOrThrow("PASSWORD_HASH_MEMORY_COST")
  }

  get timeCost(): number {
    return this.configService.getOrThrow("PASSWORD_HASH_TIME_COST")
  }

  get parallelism(): number {
    return this.configService.getOrThrow("PASSWORD_HASH_PARALLELISM")
  }

  get nodeEnv(): EnvType {
    const nodeEnv: EnvType = this.configService.getOrThrow("NODE_ENV")
    return nodeEnv
  }

  get databaseConfig(): ConfigDatabaseType {
    const dbConfig: ConfigDatabaseType = {
      connectionUrl: this.configService.getOrThrow("DATABASE_CONNECTION_URL"),
      name: this.configService.getOrThrow("DATABASE_NAME"),
      username: this.configService.getOrThrow("DATABASE_USERNAME"),
      password: this.configService.getOrThrow("DATABASE_PASSWORD"),
      port: this.configService.getOrThrow("DATABASE_PORT"),
      host: this.configService.getOrThrow("DATABASE_HOST"),
      poolMax: this.configService.get("DATABASE_POOL_MAX") ?? DATABASE_POOL_MAX_DEFAULT,
      connectTimeoutMs:
        this.configService.get("DATABASE_CONNECT_TIMEOUT_MS") ??
        DATABASE_CONNECT_TIMEOUT_MS_DEFAULT,
      statementTimeoutMs:
        this.configService.get("DATABASE_STATEMENT_TIMEOUT_MS") ??
        DATABASE_STATEMENT_TIMEOUT_MS_DEFAULT,
    }
    return dbConfig
  }

  get defaultSuperUser(): CreateUserInput {
    const defaultUserData: CreateUserInput = {
      name: this.configService.getOrThrow("SUPER_USER_NAME"),
      username: this.configService.getOrThrow("SUPER_USER_USERNAME"),
      password: this.configService.getOrThrow("SUPER_USER_PASSWORD"),
      role: Role.Admin,
    }
    return defaultUserData
  }

  get defaultMemberUser(): CreateUserInput {
    const defaultUserData: CreateUserInput = {
      name: this.configService.getOrThrow("MEMBER_USER_NAME"),
      username: this.configService.getOrThrow("MEMBER_USER_USERNAME"),
      password: this.configService.getOrThrow("MEMBER_USER_PASSWORD"),
      role: Role.Member,
    }
    return defaultUserData
  }
}
