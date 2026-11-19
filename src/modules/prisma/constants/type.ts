import type { Prisma } from "@prisma/client"
import type { AppErrorDescriptor } from "@src/app.exception.js"
import type { PRISMA_NOT_FOUND } from "@src/modules/prisma/constants/const.js"

export type PrismaKnownError = Prisma.PrismaClientKnownRequestError
export type PrismaNotFoundError = PrismaKnownError & { code: typeof PRISMA_NOT_FOUND }

/**
 * Maps one constrained column to the domain error `handlePrismaErrors` throws when the
 * database reports a violation on it.
 *
 * `field` is compared with what the database reported — a bare column name (`"username"`),
 * the compound name of a multi-column unique (`"companyId_sku"`) or a constraint/index name
 * (`"users_username_key"`) — on underscore boundaries.
 */
export type PrismaConstraintErrorMapping = {
  field: string
  error: AppErrorDescriptor
}
export type PrismaDuplicatedError = PrismaConstraintErrorMapping
export type PrismaForeignKeyError = PrismaConstraintErrorMapping

/** The part of `meta.driverAdapterError.cause` that `handlePrismaErrors` reads. */
export type DriverAdapterCause = {
  kind?: string
  constraint?: {
    fields?: unknown
    index?: unknown
  }
}
