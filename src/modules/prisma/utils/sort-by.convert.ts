import { Prisma } from "@prisma/client"
import { AppException } from "@src/app.exception.js"
import type { SortByData } from "@src/common/dto/sort-by.input.js"
import { withDeveloperMessage } from "@src/common/utils/app-error.util.js"
import { PrismaErrors } from "@src/modules/prisma/constants/errors.js"

type SortOrder = "asc" | "desc"

type SingleFieldOrderBy = Record<string, SortOrder>

type ModelSortMeta = {
  /** Scalar/enum field names usable in an `orderBy` */
  sortableFields: ReadonlySet<string>
  /** The stable order of a list read that asked for none; `null` when the model has no creation column */
  defaultOrderBy: SingleFieldOrderBy[] | null
}

/**
 * Column names recognised as a model's creation timestamp, in order of preference.
 * A model qualifies for the default order only when one of them is a scalar `DateTime` field on it.
 */
const CREATION_COLUMN_NAMES = ["createdDate", "createdAt"] as const

/**
 * Lazily-built cache of the sort metadata per model.
 * Derived from Prisma's DMMF so it always tracks the current schema — no manual lists.
 */
const sortMetaByModel = new Map<Prisma.ModelName, ModelSortMeta>()

/**
 * Returns the sort metadata of a model: the scalar/enum field names usable in an `orderBy`
 * and the default order of its list reads.
 * Relation (`object`) fields are excluded — the simple `{ field: "asc" | "desc" }`
 * shape is only valid for scalar/enum columns.
 * The default order is the creation column ({@link CREATION_COLUMN_NAMES}) ascending, followed by
 * `id` ascending as a tie-breaker when the model has a scalar `id`.
 *
 * @param model - The Prisma model name (e.g. `"Users"`)
 *
 * @returns The model's sort metadata
 * - `sortableFields` - The sortable field names; an empty set when the DMMF does not know the model
 * - `defaultOrderBy` - The default `orderBy`; `null` when the model has no creation column
 */
function getModelSortMeta(model: Prisma.ModelName): ModelSortMeta {
  const cached = sortMetaByModel.get(model)
  if (cached) return cached

  const scalarFields =
    Prisma.dmmf.datamodel.models
      .find((entry) => entry.name === model)
      ?.fields.filter((field) => field.kind !== "object") ?? []
  const sortableFields = new Set(scalarFields.map((field) => field.name))

  const creationColumn = CREATION_COLUMN_NAMES.find((name) =>
    scalarFields.some((field) => field.name === name && field.type === "DateTime"),
  )
  const defaultOrderBy: SingleFieldOrderBy[] | null = creationColumn
    ? [{ [creationColumn]: "asc" }, ...(sortableFields.has("id") ? [{ id: "asc" as const }] : [])]
    : null

  const meta: ModelSortMeta = { sortableFields, defaultOrderBy }
  sortMetaByModel.set(model, meta)
  return meta
}

/**
 * Prepares the Prisma `orderBy` fragment of the sort the caller explicitly asked for — and
 * nothing when it asked for none.
 *
 * Use it instead of {@link convertSortByToPrismaFilter} where the query has its own default order
 * (e.g. "newest first"), so the model-wide default never replaces it.
 *
 * When `model` is provided, `field` is validated against that model's real columns,
 * so an unknown field raises a `400` ({@link PrismaErrors.InvalidSortField}) instead of
 * letting Prisma throw a `PrismaClientValidationError` (which surfaces as a `500`).
 * Without `model` nothing is validated and the field reaches Prisma as given.
 *
 * @param input - The incoming sort-by payload
 * @param model - The Prisma model being queried; pass it to enable field validation
 *
 * @returns `{ orderBy: { <field>: "asc" | "desc" } }`, or `{}` when no field is requested
 *
 * @throws {AppException} PrismaErrors.InvalidSortField - When `model` is provided and `input.field` is not a sortable (scalar/enum) column on it
 *
 * @example
 * ```ts
 * const sort = convertExplicitSortByToPrismaFilter(input.sortBy, Prisma.ModelName.Users)
 * const rows = await this.prisma.users.findMany({
 * 		where,
 * 		orderBy: sort.orderBy ?? { createdDate: "desc" },
 * })
 * ```
 */
export function convertExplicitSortByToPrismaFilter(
  input: Pick<SortByData, "field" | "descending"> | undefined,
  model?: Prisma.ModelName,
): { orderBy?: SingleFieldOrderBy } {
  if (!input?.field) return {}

  if (model && !getModelSortMeta(model).sortableFields.has(input.field)) {
    throw new AppException(
      withDeveloperMessage(
        PrismaErrors.InvalidSortField,
        `"${input.field}" is not a sortable field on ${model}`,
      ),
    )
  }

  return { orderBy: { [input.field]: input.descending ? "desc" : "asc" } }
}

/**
 * Prepares a deterministic list order for offset pagination on an unchanged dataset.
 *
 * - An explicit `input.field` is used as given (validated against `model` when it is provided —
 *   see {@link convertExplicitSortByToPrismaFilter}). When the model has a scalar `id`,
 *   it is appended as a tie-breaker unless the requested field is already `id`.
 * - No field, and `model` has a creation column (a scalar `DateTime` named `createdDate` or
 *   `createdAt`, read from Prisma's DMMF): oldest first, with `id` as the tie-breaker when the
 *   model has a scalar `id`.
 * - No field, and `model` has no creation column or no `model` is passed: `{}` — the query keeps
 *   whatever order the caller (or Postgres) gives it.
 *
 * @param input - The incoming sort-by payload
 * @param model - The Prisma model being queried; pass it to enable field validation and the default order
 *
 * @returns A Prisma `orderBy` fragment to spread into `findMany`:
 * - An order by the requested field and, when available, the scalar `id`
 * - `{ orderBy: [{ <creationColumn>: "asc" }, { id: "asc" }] }` for the default order
 * - `{}` when neither applies
 *
 * @throws {AppException} PrismaErrors.InvalidSortField - When `model` is provided and `input.field` is not a sortable (scalar/enum) column on it
 *
 * @example
 * In User module --> service.ts
 * ```ts
 * const entity = this.prisma.users.findMany({
 * 		where: whereClause,
 * 		...convertSortByToPrismaFilter(input?.sortBy, Prisma.ModelName.Users),
 * 		...convertPaginationToPrismaFilter(input?.pagination)
 * })
 * ```
 */
export function convertSortByToPrismaFilter(
  input: Pick<SortByData, "field" | "descending"> | undefined,
  model?: Prisma.ModelName,
): { orderBy?: SingleFieldOrderBy | SingleFieldOrderBy[] } {
  const meta = model ? getModelSortMeta(model) : undefined
  if (input?.field) {
    const explicit = convertExplicitSortByToPrismaFilter(input, model)
    if (explicit.orderBy && meta?.sortableFields.has("id") && input.field !== "id") {
      return { orderBy: [explicit.orderBy, { id: "asc" }] }
    }
    return explicit
  }

  const defaultOrderBy = meta?.defaultOrderBy
  return defaultOrderBy ? { orderBy: defaultOrderBy.map((entry) => ({ ...entry })) } : {}
}
