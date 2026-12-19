import { Module } from "@nestjs/common"
import { ConfigModule } from "@nestjs/config"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import { validateEnv } from "@src/modules/config/validate-env.js"

@Module({
  providers: [EnvConfigService],
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      ignoreEnvFile: process.env.NODE_ENV === EnvType.Test,
      expandVariables: true,
      /**
       * Custom validation function for environment variables.
       * Validates all environment variables before they are used elsewhere.
       * Invalid configuration prevents the application from starting.
       *
       * @see {@link validateEnv}
       */
      validate: validateEnv,
    }),
  ],

  exports: [EnvConfigService],
})
export class EnvConfigModule {}
