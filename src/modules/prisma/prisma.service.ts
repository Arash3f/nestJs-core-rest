import type { OnModuleDestroy, OnModuleInit } from "@nestjs/common"
import { Injectable, Logger } from "@nestjs/common"
import { PrismaPg } from "@prisma/adapter-pg"
import { Prisma, PrismaClient } from "@prisma/client"
import type { AppErrorDescriptor } from "@src/app.exception.js"
import { AppException } from "@src/app.exception.js"
import { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { EnvType } from "@src/modules/config/types/config.type.js"
import {
  DRIVER_ADAPTER_FK_VIOLATION,
  DRIVER_ADAPTER_UNIQUE_VIOLATION,
  PRISMA_DUPLICATED_FIELD,
  PRISMA_FK_CONSTRAINT,
  PRISMA_NOT_FOUND,
} from "@src/modules/prisma/constants/const.js"
import { PrismaErrors } from "@src/modules/prisma/constants/errors.js"
import type {
  DriverAdapterCause,
  PrismaConstraintErrorMapping,
  PrismaDuplicatedError,
  PrismaForeignKeyError,
  PrismaKnownError,
} from "@src/modules/prisma/constants/type.js"
import { Pool } from "pg"

@Injectable()
export class PrismaService
  extends PrismaClient<Prisma.PrismaClientOptions, "query">
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name)
  private readonly pool: Pool
  private readonly isDev: boolean

  /**
   * Builds the client on a `pg` pool through the `@prisma/adapter-pg` driver adapter.
   *
   * Prisma logs: queries (as verbose log events) plus `info` / `warn` / `error` in development,
   * nothing under tests, `error` only everywhere else.
   *
   * The pool is capped at `DATABASE_POOL_MAX` connections (`databaseConfig.poolMax`).
   *
   * @param env - Typed environment accessor; supplies `DATABASE_CONNECTION_URL`,
   * `DATABASE_POOL_MAX` and `NODE_ENV`
   */
  constructor(env: EnvConfigService) {
    const isDev = env.nodeEnv === EnvType.Development
    const isTest = env.nodeEnv === EnvType.Test

    const log: Prisma.LogDefinition[] = isDev
      ? [
          { emit: "event", level: "query" },
          { emit: "stdout", level: "info" },
          { emit: "stdout", level: "warn" },
          { emit: "stdout", level: "error" },
        ]
      : isTest
        ? []
        : [{ emit: "stdout", level: "error" }]

    const { connectionUrl, poolMax, connectTimeoutMs, statementTimeoutMs } = env.databaseConfig
    const pool = new Pool({
      connectionString: connectionUrl,
      max: poolMax,
      connectionTimeoutMillis: connectTimeoutMs,
      statement_timeout: statementTimeoutMs,
    })

    const adapter = new PrismaPg(pool)

    super({
      adapter,
      log,
    })

    this.pool = pool
    this.isDev = isDev
  }

  /**
   * Opens the database connection when the module starts, so an unreachable database fails
   * the boot instead of the first request. In development it also logs every query.
   *
   * Runs in the `onModuleInit` phase, which always completes before any
   * `onApplicationBootstrap` consumer (e.g. `InitService` seeding) — including under
   * Nest 12's hierarchy-ordered hooks.
   *
   * @returns A promise that resolves once the client is connected
   */
  async onModuleInit(): Promise<void> {
    await this.$connect()

    if (this.isDev) {
      this.$on("query", (event: Prisma.QueryEvent) => {
        this.logger.verbose({
          query: event.query,
          params: event.params,
          durationMs: event.duration,
        })
      })
    }
  }

  /**
   * Disconnects the client and ends the `pg` pool on shutdown.
   *
   * The pool is ended by hand because the driver adapter does not dispose a pool it was
   * handed from outside — `$disconnect()` alone would leave its sockets open.
   *
   * @returns A promise that resolves once the pool has drained
   */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
    await this.pool.end()
  }

  private isPrismaKnownError(error: unknown): error is PrismaKnownError {
    return error instanceof Prisma.PrismaClientKnownRequestError
  }

  private isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((item) => typeof item === "string")
  }

  /**
   * Strips Postgres double-quotes from a constraint/column identifier.
   *
   * `@prisma/adapter-pg` parses `error.detail` for unique violations as
   * `Key ("companyId", "productCode")=...`, so camelCase columns arrive quoted
   * (e.g. `"productCode"`). Callers map against bare Prisma field names.
   *
   * @param value - Raw identifier from the driver adapter or Prisma meta
   *
   * @returns The identifier without surrounding double quotes
   */
  private normalizeConstraintIdentifier(value: string): string {
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      return value.slice(1, -1)
    }
    return value
  }

  /**
   * Normalizes a reported column list and, for a compound constraint, appends the Prisma-style
   * compound name (`"companyId_sku"` for `["companyId", "sku"]`).
   *
   * The pg driver adapter lists the columns of a compound unique one by one (quoted when they
   * are camelCase), so a mapping written in either style — a bare column or the compound name —
   * must match. The single columns are kept so a mapping on any one of them still wins.
   *
   * @param fields - Column names as the database reported them
   *
   * @returns The unquoted columns, followed by their `_`-joined compound name when there are several
   */
  private withCompoundForm(fields: string[]): string[] {
    const columns = fields.map((field) => this.normalizeConstraintIdentifier(field))
    return columns.length > 1 ? [...columns, columns.join("_")] : columns
  }

  /**
   * Extracts the constrained field name(s) from a driver-adapter constraint violation.
   *
   * The `@prisma/adapter-pg` driver reports the offending columns as either
   * `constraint.fields` (an array of column names) or, more commonly, `constraint.index`
   * (the constraint name, e.g. `"faqs_categoryId_fkey"`). This normalizes both shapes.
   *
   * @param error - The Prisma known-request error to inspect
   * @param kind - The driver-adapter cause kind to match (e.g. `"UniqueConstraintViolation"`)
   *
   * @returns The matched field/constraint names, or an empty array when the shape is unknown
   */
  private getConstraintFields(error: PrismaKnownError, kind: string): string[] {
    const cause = (error.meta as { driverAdapterError?: { cause?: DriverAdapterCause } })
      ?.driverAdapterError?.cause
    if (cause?.kind === kind) {
      if (this.isStringArray(cause.constraint?.fields)) {
        return this.withCompoundForm(cause.constraint.fields)
      }
      // pg adapter reports the constraint name (e.g. "faqs_categoryId_fkey") as `index`
      if (typeof cause.constraint?.index === "string") {
        return [cause.constraint.index]
      }
    }
    return []
  }

  /**
   * Reads the column(s) or constraint name a `P2002` unique violation was reported on.
   *
   * @param error - The `P2002` error to inspect
   *
   * @returns The reported identifiers without Postgres quotes (plus the compound name of a
   * multi-column constraint — see `withCompoundForm`), or an empty array when neither the
   * driver-adapter cause nor the legacy `meta.target` carries any
   */
  private getDuplicatedFields(error: PrismaKnownError): string[] {
    const fields = this.getConstraintFields(error, DRIVER_ADAPTER_UNIQUE_VIOLATION)
    if (fields.length) return fields
    // Legacy (pre driver-adapter) shape: the index name or the column list in `meta.target`.
    const target: unknown = error.meta?.target
    if (typeof target === "string") return [this.normalizeConstraintIdentifier(target)]
    if (this.isStringArray(target)) return this.withCompoundForm(target)
    return []
  }

  /**
   * Reads the column or constraint name a `P2003` foreign-key violation was reported on.
   *
   * @param error - The `P2003` error to inspect
   *
   * @returns The reported identifiers without Postgres quotes, or an empty array when neither
   * the driver-adapter cause nor the legacy `meta.field_name` carries any
   */
  private getForeignKeyFields(error: PrismaKnownError): string[] {
    const fields = this.getConstraintFields(error, DRIVER_ADAPTER_FK_VIOLATION)
    if (fields.length) return fields
    // Legacy (pre driver-adapter) shape: the constraint name in `meta.field_name`.
    const fieldName: unknown = error.meta?.field_name
    if (typeof fieldName === "string") return [this.normalizeConstraintIdentifier(fieldName)]
    return []
  }

  /**
   * Tests whether a database-reported constraint identifier refers to a given column.
   *
   * The pg adapter reports either the bare column name (e.g. `"username"`) or the
   * full constraint/index name (e.g. `"users_username_key"`, `"faqs_categoryId_fkey"`).
   * The match is anchored on underscore boundaries so a short column name cannot
   * accidentally match an unrelated constraint — e.g. `"name"` must NOT match
   * `"users_username_key"`, while `"username"` still does.
   *
   * @param reported - The constraint/column identifier reported by the database
   * @param field - The expected column name supplied by the caller's error mapping
   *
   * @returns `true` when `reported` equals `field`, or contains it as an underscore-delimited segment
   */
  private matchesConstraintField(reported: string, field: string): boolean {
    const normalized = this.normalizeConstraintIdentifier(reported)
    return (
      normalized === field || normalized.includes(`_${field}_`) || normalized.endsWith(`_${field}`)
    )
  }

  /**
   * Picks the caller's domain error for a constraint violation.
   *
   * Mappings are tried in the caller's order; the first one whose `field` matches any of the
   * reported identifiers wins.
   *
   * @param reportedFields - Column/constraint identifiers the database reported
   * @param mappings - The caller's field → error mappings, if any
   *
   * @returns The matched descriptor, or `undefined` when nothing matches
   */
  private findMappedError(
    reportedFields: string[],
    mappings: PrismaConstraintErrorMapping[] | undefined,
  ): AppErrorDescriptor | undefined {
    return mappings?.find((mapping) =>
      reportedFields.some((reported) => this.matchesConstraintField(reported, mapping.field)),
    )?.error
  }

  /**
   * Turns a caught Prisma error into the matching domain error. Always throws.
   *
   * - **`P2025`** (record not found — `findUniqueOrThrow`, `update`, `delete`, …) → `notFoundError`,
   *   or `PrismaErrors.RowNotFound` when none is given.
   * - **`P2002`** (unique violation) → the first `duplicatedErrors` entry whose `field` matches a
   *   reported column, or `PrismaErrors.FieldIsDuplicated`.
   * - **`P2003`** (foreign-key violation — writing a reference to a missing row, or deleting a row
   *   that is still referenced) → the first matching `foreignKeyErrors` entry, or
   *   `PrismaErrors.ForeignKeyConstraintFailed`.
   * - Any other Prisma code, and any error that is not a Prisma known-request error, is re-thrown
   *   unchanged.
   *
   * What the database reports depends on the violation. For a unique violation the pg driver
   * adapter lists the columns one by one (`["companyId", "sku"]`, quoted when camelCase); the
   * handler also derives the Prisma compound name from them, so a composite unique may be mapped
   * by any of its **bare column names** or by its compound spelling (`"companyId_sku"`). A
   * partial unique index on one column is reported by that single column, so it must be mapped by
   * the bare column, not by the index name. A foreign-key violation is reported by its constraint
   * name (`"faqs_categoryId_fkey"`), which a bare column name matches on underscore boundaries.
   *
   * The return type is `never`, so a `try` block may end in this call and still satisfy the
   * enclosing method's return type.
   *
   * @param info - Handler input
   * @param info.error - The caught error to inspect and map
   * @param info.notFoundError - Descriptor thrown on `P2025` instead of the default `PrismaErrors.RowNotFound`
   * @param info.duplicatedErrors - Field-specific duplicate (`P2002`) error mappings
   * @param info.foreignKeyErrors - Field-specific foreign-key (`P2003`) error mappings
   *
   * @returns Never returns — every path throws
   *
   * @throws {AppException} notFoundError ?? PrismaErrors.RowNotFound - On `P2025` (record not found)
   * @throws {AppException} matched duplicatedErrors entry ?? PrismaErrors.FieldIsDuplicated - On `P2002` (unique constraint violation)
   * @throws {AppException} matched foreignKeyErrors entry ?? PrismaErrors.ForeignKeyConstraintFailed - On `P2003` (foreign-key constraint violation)
   * @throws The original error - When it is not a Prisma known-request error, or carries any other Prisma code
   *
   * @example
   * Basic usage with default errors:
   * ```typescript
   * try {
   *   return await this.prisma.user.findUniqueOrThrow({
   *     where: { id: userId }
   *   })
   * } catch (error) {
   *   this.prisma.handlePrismaErrors({ error })
   * }
   * ```
   *
   * @example
   * Combine not found and duplicate handling:
   * ```typescript
   * try {
   *   return await this.prisma.category.update({
   *     where: { id: categoryId },
   *     data: { slug: "new-slug" }
   *   })
   * } catch (error) {
   *   this.prisma.handlePrismaErrors({
   *     error,
   *     notFoundError: CategoryErrors.CategoryNotFound,
   *     duplicatedErrors: [
   *       {
   *         error: CategoryErrors.SlugIsDuplicated,
   *         field: Prisma.CategoryScalarFieldEnum.slug
   *       }
   *     ]
   *   })
   * }
   * ```
   */
  handlePrismaErrors(info: {
    error: unknown
    notFoundError?: AppErrorDescriptor
    duplicatedErrors?: PrismaDuplicatedError[]
    foreignKeyErrors?: PrismaForeignKeyError[]
  }): never {
    const { error, notFoundError, duplicatedErrors, foreignKeyErrors } = info
    if (!this.isPrismaKnownError(error)) {
      throw error
    }
    if (error.code === PRISMA_NOT_FOUND) {
      throw new AppException(notFoundError ?? PrismaErrors.RowNotFound)
    }
    if (error.code === PRISMA_DUPLICATED_FIELD) {
      const matched = this.findMappedError(this.getDuplicatedFields(error), duplicatedErrors)
      throw new AppException(matched ?? PrismaErrors.FieldIsDuplicated)
    }
    if (error.code === PRISMA_FK_CONSTRAINT) {
      const matched = this.findMappedError(this.getForeignKeyFields(error), foreignKeyErrors)
      throw new AppException(matched ?? PrismaErrors.ForeignKeyConstraintFailed)
    }
    throw error
  }
}
