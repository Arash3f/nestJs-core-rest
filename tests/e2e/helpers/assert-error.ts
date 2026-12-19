import type { AppErrorDescriptor } from "@src/app.exception.js"

/**
 * Asserts an HTTP call rejects with the expected domain error body.
 *
 * @param call - Async function expected to throw an Axios error
 * @param expected - The {@link AppErrorDescriptor} to match on the response body
 *
 * @example
 * ```ts
 * await expectAppError(
 *   () => api.main.auth.logIn({ username: "ghost", password: "x" }),
 *   AuthErrors.IncorrectUsernameOrPassword,
 * )
 * ```
 */
export async function expectAppError(
  call: () => Promise<unknown>,
  expected: AppErrorDescriptor,
): Promise<void> {
  await expect(call()).rejects.toMatchObject({ response: { data: expected } })
}

/** Asserts the shared validation error status and body. */
export async function expectValidationError(call: () => Promise<unknown>): Promise<void> {
  await expect(call()).rejects.toMatchObject({
    response: {
      status: 400,
      data: { statusCode: 400, code: 9999, module: "AppModule" },
    },
  })
}
