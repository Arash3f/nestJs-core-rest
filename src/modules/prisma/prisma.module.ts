import { Module } from "@nestjs/common"
import { EnvConfigModule } from "@src/modules/config/env-config.module.js"
import { PrismaService } from "@src/modules/prisma/prisma.service.js"

@Module({
  exports: [PrismaService],
  imports: [EnvConfigModule],
  providers: [PrismaService],
})
export class PrismaModule {}
