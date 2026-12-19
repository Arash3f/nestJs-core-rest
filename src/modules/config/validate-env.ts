import { Logger } from "@nestjs/common"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { type EnvConfigModel, envConfigSchema } from "@src/modules/config/model/env-config.model.js"

/**
 * Validates environment variables against {@link envConfigSchema}.
 *
 * On failure, logs each Zod issue and rejects application startup.
 *
 * @param config - Raw configuration object (typically from `process.env`)
 * @returns Validated configuration typed as {@link EnvConfigModel}
 */
export function validateEnv(config: Record<string, unknown>): EnvConfigModel {
  const logger = new Logger(EnvConfigService.name)
  const result = envConfigSchema.safeParse(config)

  if (!result.success) {
    for (const issue of result.error.issues) {
      const path = issue.path.length > 0 ? issue.path.join(".") : "(root)"
      logger.error(`${path}: ${issue.message}`)
    }
    throw new Error("Invalid environment configuration")
  }

  return result.data
}
