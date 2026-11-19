import type { AppErrorDescriptor } from "@src/app.exception.js"
import type { AxiosError } from "axios"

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
  try {
    await call()
  } catch (err) {
    const error = err as AxiosError
    expect(error.response?.data).toMatchObject(expected)
    return
  }
  throw new Error(`Expected the request to fail with ${expected.module}#${expected.code}`)
}
