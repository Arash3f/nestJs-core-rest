import { Controller, Get, SerializeOptions, ServiceUnavailableException } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import { appExceptionResponseSchema } from "@src/common/dto/error-response.dto.js"
import { type HealthOutput, healthOutputSchema } from "@src/modules/health/dto/health.output.js"
import { PrismaService } from "@src/modules/prisma/prisma.service.js"
import { z } from "zod"

const livenessSchema = z.object({ status: z.literal("ok") }).meta({ id: "LivenessOutput" })

/**
 * Liveness/readiness probe for orchestrators and load balancers.
 */
@ApiTags("Health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("live")
  @ApiOperation({ operationId: "liveness", summary: "Process liveness check" })
  @ApiResponse({ status: 200, standardSchema: livenessSchema })
  @SerializeOptions({ schema: livenessSchema })
  liveness(): z.infer<typeof livenessSchema> {
    return { status: "ok" }
  }

  /**
   * Returns OK when the process is up and the database is reachable.
   *
   * @returns Health status, database connectivity, and timestamp.
   * @throws {ServiceUnavailableException} When the database cannot be reached.
   */
  @Get()
  @ApiOperation({ operationId: "health", summary: "Database readiness check" })
  @ApiResponse({ status: 200, standardSchema: healthOutputSchema })
  @ApiResponse({
    status: 503,
    description: "Database unreachable",
    standardSchema: appExceptionResponseSchema,
  })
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
