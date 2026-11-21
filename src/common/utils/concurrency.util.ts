/**
 * Runs tasks concurrently with a ceiling on how many are in flight.
 *
 * @remarks
 * An unbounded `Promise.all` lets one caller monopolise a shared resource (the DB pool, an
 * external API's rate limit). A fixed pool of runners draining a shared cursor keeps that
 * bounded while still finishing as fast as the slowest task allows.
 *
 * @param tasks - Thunks to run. Each must settle; rejections propagate.
 * @param limit - Maximum number of tasks in flight; values below 1 are treated as 1.
 *
 * @returns The task results, in the order the tasks were given.
 *
 * @example
 * ```ts
 * const users = await runWithConcurrency(
 *   ids.map((id) => () => this.prisma.users.findUnique({ where: { id } })),
 *   8,
 * )
 * ```
 */
export async function runWithConcurrency<T>(
  tasks: ReadonlyArray<() => Promise<T>>,
  limit: number,
): Promise<T[]> {
  const results = Array.from({ length: tasks.length }) as T[]
  const workerCount = Math.min(Math.max(1, limit), tasks.length)
  let cursor = 0

  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < tasks.length) {
      const index = cursor
      cursor += 1
      results[index] = await tasks[index]()
    }
  })

  await Promise.all(workers)

  return results
}
