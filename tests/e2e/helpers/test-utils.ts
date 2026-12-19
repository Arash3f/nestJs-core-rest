import type { CreateUserInput } from "@src/modules/user/dto/create-user.input.js"
import * as argon2 from "argon2"
import { Api as APPApi } from "swagger/Api.js"

import type { E2eContext } from "./e2e-app.js"

/**
 * Helper used by e2e specs to drive the running app over HTTP (via the
 * generated Swagger client) and to seed/reset the database directly through
 * Prisma. A single instance is shared across a spec file: configure it once
 * from the suite's E2E context, then switch auth context per test with the `set*Mode` methods.
 *
 * Two roles can be impersonated, matching the app's single privileged guard:
 * - admin  (`Role.Admin`)  → passes `IsAdminGuard`
 * - member (`Role.Member`) → fails `IsAdminGuard`, passes `IsLoggedInGuard`
 *
 * Both fixtures come from the validated env config (`defaultSuperUser`, whose
 * role is `Role.Admin`, and `defaultMemberUser`), so credentials stay in sync
 * with what the app's `InitService` seeds.
 */
export class TestApiCaller {
  /**
   * Generated Swagger client pointed at the locally running app.
   */
  readonly main: APPApi<unknown>

  constructor(private readonly context: E2eContext) {
    this.main = new APPApi({ baseURL: context.baseUrl, timeout: 10_000 })
  }

  /**
   * Sets (or clears) the `Authorization` header on the shared axios instance so
   * every subsequent request carries it.
   *
   * Mutates the axios instance defaults rather than replacing its `request`
   * method, so the generated client's `HttpClient.request` pipeline stays intact.
   *
   * @param accessToken - The bearer token to attach, or `null` to go anonymous.
   */
  private setAuthToken(accessToken: string | null) {
    const headers = this.main.instance.defaults.headers.common
    if (accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`
    } else {
      delete headers["Authorization"]
    }
  }

  /**
   * Logs in as the default admin user (`Role.Admin`) and attaches the bearer
   * token to every subsequent request, granting admin-guarded routes
   * (`IsAdminGuard`).
   *
   * @returns A promise that resolves once the admin token is attached.
   */
  async setAdminMode() {
    await this.loginAs(
      this.context.apiConfig.defaultSuperUser.username,
      this.context.apiConfig.defaultSuperUser.password,
    )
  }

  /**
   * Logs in as the member (non-privileged) fixture user and attaches the bearer
   * token to every subsequent request — used to assert access denial on
   * admin-guarded routes.
   *
   * @returns A promise that resolves once the member token is attached.
   */
  async setMemberMode() {
    await this.loginAs(
      this.context.apiConfig.defaultMemberUser.username,
      this.context.apiConfig.defaultMemberUser.password,
    )
  }

  /**
   * Clears any attached bearer token, so subsequent requests are anonymous.
   */
  setAnonymousMode() {
    this.setAuthToken(null)
  }

  /**
   * Logs in as an arbitrary user and attaches the resulting bearer token.
   *
   * @param username - The user's username.
   * @param password - The user's password.
   *
   * @returns A promise that resolves once the user's token is attached.
   */
  async loginAs(username: string, password: string) {
    this.setAnonymousMode()

    const {
      data: { accessToken },
    } = await this.main.auth.logIn({ username, password })

    this.setAuthToken(String(accessToken))
  }

  /**
   * Hashes a password exactly the way `AuthService.generatedHashedPassword`
   * does (Argon2id with the configured memory/time/parallelism cost), so a
   * directly-seeded user can authenticate through the real login flow.
   *
   * @param password - The plaintext password to hash.
   *
   * @returns A promise resolving to the encoded Argon2 hash.
   */
  private hashPassword(password: string): Promise<string> {
    return argon2.hash(password, {
      type: argon2.argon2id,
      memoryCost: this.context.apiConfig.memoryCost,
      timeCost: this.context.apiConfig.timeCost,
      parallelism: this.context.apiConfig.parallelism,
    })
  }

  /**
   * Seeds a single user row directly via Prisma (bypassing the HTTP API).
   *
   * The username is lower-cased to match the login lookup
   * (`AuthService.verifyUserExistenceByUsername`), and the password is hashed
   * with {@link TestApiCaller.hashPassword} so the seeded user can log in.
   *
   * @param user - Name, username, password and role for the new user.
   *
   * @returns A promise that resolves once the user row is created.
   */
  private async seedUser(user: CreateUserInput) {
    await this.context.prisma.users.create({
      data: {
        name: user.name,
        username: user.username.toLowerCase(),
        passwordHash: await this.hashPassword(user.password),
        role: user.role,
      },
    })
  }

  /**
   * Seeds the default admin user (`Role.Admin`) directly via Prisma.
   *
   * The matching login helper is {@link TestApiCaller.setAdminMode}. Unlike the
   * app's `InitService`, this seeds only the user row, keeping the database
   * minimal for exact-count assertions.
   *
   * @returns A promise that resolves once the user row is created.
   */
  async createAdminUser() {
    await this.seedUser(this.context.apiConfig.defaultSuperUser)
  }

  /**
   * Seeds the default member (non-privileged) user (`Role.Member`) directly via
   * Prisma.
   *
   * The matching login helper is {@link TestApiCaller.setMemberMode}. The user
   * is deliberately not privileged so denial tests can verify guard behaviour.
   *
   * @returns A promise that resolves once the user row is created.
   */
  async createMemberUser() {
    await this.seedUser(this.context.apiConfig.defaultMemberUser)
  }
}
