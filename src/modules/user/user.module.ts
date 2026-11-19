import { Module } from "@nestjs/common"
import { GuardsModule } from "@src/common/guards/guards.module.js"
import { AuthModule } from "@src/modules/auth/auth.module.js"
import { PrismaModule } from "@src/modules/prisma/prisma.module.js"
import { UserController } from "@src/modules/user/user.controller.js"
import { UserService } from "@src/modules/user/user.service.js"

@Module({
  providers: [UserService],
  imports: [PrismaModule, AuthModule, GuardsModule],
  controllers: [UserController],
})
export class UserModule {}
