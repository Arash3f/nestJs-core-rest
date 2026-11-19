import { Module } from "@nestjs/common"
import { IsAdminGuard } from "@src/common/guards/is-admin.guard.js"
import { IsLoggedInGuard } from "@src/common/guards/is-logged-in.guard.js"
import { PrismaModule } from "@src/modules/prisma/prisma.module.js"

/**
 * Registers route guards that depend on {@link PrismaService} so Nest can inject
 * dependencies when they are referenced via `@UseGuards(...)`.
 */
@Module({
  imports: [PrismaModule],
  providers: [IsLoggedInGuard, IsAdminGuard],
  exports: [IsLoggedInGuard, IsAdminGuard],
})
export class GuardsModule {}
