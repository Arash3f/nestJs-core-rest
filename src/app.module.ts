import { Module } from "@nestjs/common"
import { ThrottlerModule } from "@nestjs/throttler"
import { AuthModule } from "@src/modules/auth/auth.module.js"
import { EnvConfigModule } from "@src/modules/config/env-config.module.js"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import { EventLoopMonitorModule } from "@src/modules/event-loop-monitor/event-loop-monitor.module.js"
import { HealthModule } from "@src/modules/health/health.module.js"
import { InitModule } from "@src/modules/init/init.module.js"
import { PrismaModule } from "@src/modules/prisma/prisma.module.js"
import { UserModule } from "@src/modules/user/user.module.js"
import { isObserveEnabled, ObserveModule, observeRootOptions } from "@src/observe.js"

@Module({
  imports: [
    ...(isObserveEnabled() ? [ObserveModule.forRoot(observeRootOptions())] : []),
    PrismaModule,
    EnvConfigModule,
    ThrottlerModule.forRootAsync({
      imports: [EnvConfigModule],
      inject: [EnvConfigService],
      useFactory: (env: EnvConfigService) => ({
        skipIf: () => env.nodeEnv === EnvType.Test,
        throttlers: [{ ttl: env.throttleTtlMs, limit: env.throttleLimit }],
      }),
    }),
    AuthModule,
    InitModule,
    UserModule,
    HealthModule,
    EventLoopMonitorModule,
  ],
})
export class AppModule {}
