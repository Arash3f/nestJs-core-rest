import { ApiProperty } from "@nestjs/swagger"

export class HealthOutput {
  @ApiProperty({ type: String, example: "ok" })
  status: string

  @ApiProperty({ type: String, example: "ok" })
  database: string

  @ApiProperty({ type: String, example: "2026-01-01T00:00:00.000Z" })
  timestamp: string
}
