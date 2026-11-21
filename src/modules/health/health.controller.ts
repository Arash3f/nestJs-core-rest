import { Controller, Get, SerializeOptions, ServiceUnavailableException } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import { type HealthOutput, healthOutputSchema } from "@src/modules/health/dto/health.output.js"
import { PrismaService } from "@src/modules/prisma/prisma.service.js"

/**
 * Liveness/readiness probe for orchestrators and load balancers.
 */
@ApiTags("Health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns OK when the process is up and the database is reachable.
   *
   * @returns Health status, database connectivity, and timestamp.
   * @throws {ServiceUnavailableException} When the database cannot be reached.
   */
  @Get()
  @ApiOperation({ operationId: "health", summary: "Health check" })
  @ApiResponse({ status: 200, standardSchema: healthOutputSchema })
  @ApiResponse({ status: 503, description: "Database unreachable" })
  @SerializeOptions({ schema: healthOutputSchema })
  async check(): Promise<HealthOutput> {
    const timestamp = new Date().toISOString()

    try {
      await this.prisma.$queryRaw`SELECT 1`
      return { status: "ok", database: "ok", timestamp }
    } catch {
      throw new ServiceUnavailableException({
        status: "error",
        database: "down",
        timestamp,
      })
    }
  }
}
