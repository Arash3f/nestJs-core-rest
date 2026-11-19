import { Module } from "@nestjs/common"
import { HealthController } from "@src/modules/health/health.controller.js"
import { PrismaModule } from "@src/modules/prisma/prisma.module.js"

@Module({
  imports: [PrismaModule],
  controllers: [HealthController],
})
export class HealthModule {}
