import { ApiPropertyOptional } from "@nestjs/swagger"
import { convertPaginationToPrismaFilter } from "@src/modules/prisma/utils/pagination.convert.js"
import { IsBoolean, IsNumber, IsOptional, Max, Min } from "class-validator"

/**
 * Data transfer object for Pagination Input
 */
export class PaginationData {
  @ApiPropertyOptional({
    type: Number,
    default: 10,
    minimum: 0,
    maximum: 200,
  })
  @IsOptional()
  @Min(0)
  @Max(200)
  @IsNumber()
  take?: number = 10

  @ApiPropertyOptional({
    type: Number,
    default: 0,
    minimum: 0,
  })
  @IsOptional()
  @Min(0)
  @IsNumber()
  skip?: number = 0

  /**
   * When `true`, skips pagination and returns every matching row (`take`/`skip` are ignored).
   */
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      "When true, skips paging and returns every matching record. take and skip are ignored.",
  })
  @IsOptional()
  @IsBoolean()
  all?: boolean = false

  /**
   * Prepares the final `{ take, skip }` object for a Prisma pagination filter.
   * When `all` is true, returns an empty object so Prisma does not limit the result set.
   *
   * @returns a Prisma pagination fragment with the resolved `take` and `skip` values, or `{}` when `all` is true
   * @example
   * In User module --> service.ts
   * ```ts
   * const entity = this.prisma.users.findMany({
   * 		where: whereClause,
   * 		...input?.sortBy?.convertToPrismaFilter(Prisma.ModelName.Users),
   * 		...input?.pagination?.convertToPrismaFilter()
   * })
   * ```
   */
  convertToPrismaFilter() {
    return convertPaginationToPrismaFilter(this)
  }
}
