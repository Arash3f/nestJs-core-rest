export const PRISMA_NOT_FOUND = "P2025"
export const PRISMA_DUPLICATED_FIELD = "P2002"
export const PRISMA_FK_CONSTRAINT = "P2003"

/** `cause.kind` the `@prisma/adapter-pg` driver sets on a unique violation (Postgres `23505`). */
export const DRIVER_ADAPTER_UNIQUE_VIOLATION = "UniqueConstraintViolation"
/** `cause.kind` the `@prisma/adapter-pg` driver sets on a foreign-key violation (Postgres `23503`). */
export const DRIVER_ADAPTER_FK_VIOLATION = "ForeignKeyConstraintViolation"
