import { Module } from "@nestjs/common"
import { EnvConfigModule } from "@src/modules/config/env-config.module.js"
import { InitService } from "@src/modules/init/init.service.js"
import { PrismaModule } from "@src/modules/prisma/prisma.module.js"

@Module({
  providers: [InitService],
  imports: [PrismaModule, EnvConfigModule],
  exports: [InitService],
})
export class InitModule {}
