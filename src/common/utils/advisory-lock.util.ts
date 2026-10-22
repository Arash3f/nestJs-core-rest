import type { Prisma } from "@prisma/client"

/**
 * Serializes every writer of one logical resource until the surrounding transaction ends, so a
 * read-modify-write that Postgres cannot make atomic on its own (append-if-absent on an array
 * column, "next number in sequence", an overlap check followed by an insert) cannot interleave
 * with a second copy of itself.
 *
 * The lock is **transaction-scoped**: Postgres releases it when `tx` commits or rolls back, so it
 * is never released by hand and cannot leak out of a failed transaction. That is also why the
 * parameter is a `Prisma.TransactionClient` — taking this lock outside a transaction would grab
 * and drop it in the same statement, guarding nothing.
 *
 * Two properties worth knowing before relying on it:
 * - **It guards a key, not rows.** Only the writers that take the *same* key are serialized.
 *   Nothing stops a future code path from writing the same rows without taking it, so the call
 *   belongs at the top of every transaction that performs the guarded sequence.
 * - **`hashtext` is 32-bit**, so two unrelated keys can collide and serialize against each other.
 *   That costs a little contention and is never a correctness problem.
 *
 * @param tx - Transaction client; the lock is released when it commits or rolls back
 * @param namespace - Stable name of the guarded resource kind, e.g. `"invoice-number"`
 * @param parts - Identifiers of the single instance being guarded; joined into the lock key with
 *   `:` after the namespace, so `("invoice-number", companyId, year)` locks `invoice-number:<id>:<year>`
 *
 * @returns Promise that resolves once the lock is held
 *
 * @example
 * ```ts
 * await prisma.$transaction(async (tx) => {
 *   await takeAdvisoryLock(tx, "invoice-number", companyId, year)
 *   const last = await tx.invoices.findFirst({ where: { companyId }, orderBy: { number: "desc" } })
 *   await tx.invoices.create({ data: { companyId, number: (last?.number ?? 0) + 1 } })
 * })
 * ```
 */
export async function takeAdvisoryLock(
  tx: Prisma.TransactionClient,
  namespace: string,
  ...parts: (string | number)[]
): Promise<void> {
  const key = [namespace, ...parts].join(":")

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`
}
