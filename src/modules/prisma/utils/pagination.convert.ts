import type { PaginationData } from "@src/common/dto/pagination.input.js"

const DEFAULT_TAKE = 10
const DEFAULT_SKIP = 0

/**
 * Prepares the Prisma pagination fragment (`take`/`skip`) from a pagination payload.
 *
 * A `take` or `skip` of `0` is kept as given — only a missing value falls back to the default.
 *
 * @param input - The incoming pagination payload; when omitted, defaults to `take: 10`, `skip: 0`
 *
 * @returns A Prisma `{ take, skip }` fragment to spread into a `findMany`, or `{}` when
 * `input.all` is `true` so Prisma returns every matching row
 *
 * @example
 * In User module --> service.ts
 * ```ts
 * const entity = this.prisma.users.findMany({
 * 		where: whereClause,
 * 		...convertSortByToPrismaFilter(input?.sortBy),
 * 		...convertPaginationToPrismaFilter(input?.pagination)
 * })
 * ```
 */
export function convertPaginationToPrismaFilter(
  input: Pick<PaginationData, "take" | "skip" | "all"> | undefined,
): { take?: number; skip?: number } {
  if (input?.all) {
    return {}
  }

  return {
    take: input?.take ?? DEFAULT_TAKE,
    skip: input?.skip ?? DEFAULT_SKIP,
  }
}
