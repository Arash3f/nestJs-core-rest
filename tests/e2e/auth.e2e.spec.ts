import { AuthErrors } from "@src/modules/auth/constants/errors.js"
import { AuthService } from "@src/modules/auth/auth.service.js"
import { PrismaErrors } from "@src/modules/prisma/constants/errors.js"
import type { PrismaService } from "@src/modules/prisma/prisma.service.js"
import { UserErrors } from "@src/modules/user/constants/errors.js"
import type {
  ChangePasswordInput,
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
} from "swagger/Api.js"

import { expectAppError, expectValidationError } from "./helpers/assert-error.js"
import { createE2eApp, type E2eContext } from "./helpers/e2e-app.js"
import { TestApiCaller } from "./helpers/test-utils.js"

function createSignal() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

describe("Auth", () => {
  let api: TestApiCaller
  let ctx: E2eContext
  let prisma: PrismaService

  /**
   * * FakeId used for not-found tests (valid UUID shape, never seeded)
   */
  const FAKEID = "98a753df-bf91-45f0-914f-35acd9966ad5"

  /** The admin (`Role.Admin`) fixture credentials, from the validated env config. */
  let admin: { username: string; password: string }
  /** The member (`Role.Member`) fixture credentials, from the validated env config. */
  let member: { username: string; password: string }

  /**
   * Asserts a string is shaped like a JWT (three dot-separated segments).
   *
   * @param token - The token to inspect.
   */
  const expectJwt = (token: string) => {
    expect(typeof token).toBe("string")
    expect(token.split(".")).toHaveLength(3)
  }

  beforeAll(async () => {
    ctx = await createE2eApp()
    prisma = ctx.prisma
    api = new TestApiCaller(ctx)
    const { apiConfig } = ctx

    admin = {
      username: apiConfig.defaultSuperUser.username,
      password: apiConfig.defaultSuperUser.password,
    }
    member = {
      username: apiConfig.defaultMemberUser.username,
      password: apiConfig.defaultMemberUser.password,
    }
  })

  beforeEach(async () => {
    api.setAnonymousMode()
    await ctx.resetDatabase()
    await api.createAdminUser()
    await api.createMemberUser()
    await api.setAdminMode()
  })

  afterAll(async () => {
    await ctx?.close()
  })

  /**
   * ! ------------------- !
   * ! | LogIn             | !
   * ! ------------------- !
   */
  describe("LogIn", () => {
    it("+ returns an access/refresh token pair for valid credentials", async () => {
      api.setAnonymousMode()

      const { data } = await api.main.auth.logIn(admin)

      expectJwt(data.accessToken)
      expectJwt(data.refreshToken)
    })

    it("+ is case-insensitive on the username", async () => {
      api.setAnonymousMode()

      const { data } = await api.main.auth.logIn({
        username: admin.username.toUpperCase(),
        password: admin.password,
      })

      expectJwt(data.accessToken)
    })

    it("+ persists a refresh-token hash on the user", async () => {
      api.setAnonymousMode()

      await api.main.auth.logIn(member)

      const row = await prisma.users.findUniqueOrThrow({
        where: { username: member.username.toLowerCase() },
      })
      expect(row.refreshTokenHash).not.toBeNull()
    })

    it("- IncorrectUsernameOrPassword for a wrong password", async () => {
      api.setAnonymousMode()

      await expectAppError(
        () => api.main.auth.logIn({ username: admin.username, password: "definitely-wrong" }),
        AuthErrors.IncorrectUsernameOrPassword,
      )
    })

    it("- IncorrectUsernameOrPassword for an unknown username", async () => {
      api.setAnonymousMode()

      await expectAppError(
        () => api.main.auth.logIn({ username: "ghost", password: "whatever" }),
        AuthErrors.IncorrectUsernameOrPassword,
      )
    })
  })

  /**
   * ! ------------------- !
   * ! | Register          | !
   * ! ------------------- !
   */
  describe("Register", () => {
    const NEW_USER = { name: "New User", username: "New.User", password: "S3cret!pass" }

    it("+ creates a Member, auto-logs in, and returns tokens", async () => {
      api.setAnonymousMode()

      const { data, status } = await api.main.auth.register(NEW_USER)
      expect(status).toBe(201)
      expectJwt(data.accessToken)
      expectJwt(data.refreshToken)

      const row = await prisma.users.findUniqueOrThrow({
        where: { username: NEW_USER.username.toLowerCase() },
      })
      // role is forced server-side, never taken from the request
      expect(row.role).toBe("Member")
      expect(row.name).toBe(NEW_USER.name)
    })

    it("+ lower-cases the username before storing", async () => {
      api.setAnonymousMode()

      await api.main.auth.register(NEW_USER)

      const row = await prisma.users.findFirst({
        where: { username: NEW_USER.username.toLowerCase() },
      })
      expect(row).not.toBeNull()
    })

    it("- UsernameIsDuplicated for an existing username", async () => {
      api.setAnonymousMode()

      // the member fixture already exists
      await expectAppError(
        () => api.main.auth.register({ ...NEW_USER, username: member.username }),
        UserErrors.UsernameIsDuplicated,
      )
    })
  })

  /**
   * ! ------------------- !
   * ! | Logout            | !
   * ! ------------------- !
   */
  describe("Logout", () => {
    it("+ clears the stored refresh-token hash and returns success", async () => {
      await api.setMemberMode()

      const { data } = await api.main.auth.logout()
      expect(data.success).toBe(true)

      const row = await prisma.users.findUniqueOrThrow({
        where: { username: member.username.toLowerCase() },
      })
      expect(row.refreshTokenHash).toBeNull()
    })

    it("- UserIsNotAuthorized for an anonymous request", async () => {
      api.setAnonymousMode()

      await expectAppError(() => api.main.auth.logout(), AuthErrors.UserIsNotAuthorized)
    })
  })

  /**
   * ! ------------------- !
   * ! | ChangePassword    | !
   * ! ------------------- !
   */
  describe("ChangePassword", () => {
    const NEW_PASSWORD = "Br4ndN3wP@ss"

    it("+ updates the target user's password (old fails, new works)", async () => {
      const row = await prisma.users.findUniqueOrThrow({
        where: { username: member.username.toLowerCase() },
      })

      api.setAnonymousMode()
      const { data: sessionBeforeChange } = await api.main.auth.logIn(member)
      await api.setAdminMode()

      const { data } = await api.main.auth.changePassword({
        where: { id: row.id },
        data: { newPassword: NEW_PASSWORD },
      })
      expect(data.success).toBe(true)

      // refresh tokens issued before the password change are revoked
      api.setAnonymousMode()
      await expectAppError(
        () => api.main.auth.refreshToken({ refreshToken: sessionBeforeChange.refreshToken }),
        AuthErrors.UserIsNotAuthorized,
      )

      // the old password no longer authenticates
      await expectAppError(
        () => api.main.auth.logIn(member),
        AuthErrors.IncorrectUsernameOrPassword,
      )

      // the new password does
      const { data: tokens } = await api.main.auth.logIn({
        username: member.username,
        password: NEW_PASSWORD,
      })
      expectJwt(tokens.accessToken)
    })

    it("- UserNotFound for an unknown target id", async () => {
      await expectAppError(
        () =>
          api.main.auth.changePassword({
            where: { id: FAKEID },
            data: { newPassword: NEW_PASSWORD },
          }),
        UserErrors.UserNotFound,
      )
    })

    it("- UserIsNotAuthorized for an anonymous request", async () => {
      const row = await prisma.users.findUniqueOrThrow({
        where: { username: member.username.toLowerCase() },
      })
      api.setAnonymousMode()

      await expectAppError(
        () =>
          api.main.auth.changePassword({
            where: { id: row.id },
            data: { newPassword: NEW_PASSWORD },
          }),
        AuthErrors.UserIsNotAuthorized,
      )
    })

    it("- AccessDenied for a non-admin member", async () => {
      const row = await prisma.users.findUniqueOrThrow({
        where: { username: member.username.toLowerCase() },
      })
      await api.setMemberMode()

      await expectAppError(
        () =>
          api.main.auth.changePassword({
            where: { id: row.id },
            data: { newPassword: NEW_PASSWORD },
          }),
        AuthErrors.AccessDenied,
      )
    })
  })

  /**
   * ! ------------------- !
   * ! | ChangeMyPassword  | !
   * ! ------------------- !
   */
  describe("ChangeMyPassword", () => {
    const NEW_PASSWORD = "MyN3wP@ssw0rd"

    it("+ lets a member change their own password and clears the refresh hash", async () => {
      await api.setMemberMode()

      const { data } = await api.main.auth.changeMyPassword({
        currentPassword: member.password,
        newPassword: NEW_PASSWORD,
      })
      expect(data.success).toBe(true)

      const row = await prisma.users.findUniqueOrThrow({
        where: { username: member.username.toLowerCase() },
      })
      expect(row.refreshTokenHash).toBeNull()

      api.setAnonymousMode()
      await expectAppError(
        () => api.main.auth.logIn(member),
        AuthErrors.IncorrectUsernameOrPassword,
      )

      const { data: tokens } = await api.main.auth.logIn({
        username: member.username,
        password: NEW_PASSWORD,
      })
      expectJwt(tokens.accessToken)
    })

    it("- IncorrectCurrentPassword when the current password is wrong", async () => {
      await api.setMemberMode()

      await expectAppError(
        () =>
          api.main.auth.changeMyPassword({
            currentPassword: "definitely-wrong",
            newPassword: NEW_PASSWORD,
          }),
        AuthErrors.IncorrectCurrentPassword,
      )
    })

    it("- UserIsNotAuthorized for an anonymous request", async () => {
      api.setAnonymousMode()

      await expectAppError(
        () =>
          api.main.auth.changeMyPassword({
            currentPassword: member.password,
            newPassword: NEW_PASSWORD,
          }),
        AuthErrors.UserIsNotAuthorized,
      )
    })
  })

  /**
   * ! ------------------- !
   * ! | RefreshToken      | !
   * ! ------------------- !
   */
  describe("RefreshToken", () => {
    it("+ exchanges a valid refresh token for a fresh, usable token pair", async () => {
      api.setAnonymousMode()
      const { data: first } = await api.main.auth.logIn(member)

      const { data: rotated } = await api.main.auth.refreshToken({
        refreshToken: first.refreshToken,
      })
      expectJwt(rotated.accessToken)
      expectJwt(rotated.refreshToken)
      expect(rotated.refreshToken).not.toBe(first.refreshToken)
      await expectAppError(
        () => api.main.auth.refreshToken({ refreshToken: first.refreshToken }),
        AuthErrors.InValidRefreshToken,
      )

      // the issued refresh token can itself be exchanged again
      const { data: again } = await api.main.auth.refreshToken({
        refreshToken: rotated.refreshToken,
      })
      expectJwt(again.accessToken)
    })

    it("accepts only one concurrent rotation of the same session", async () => {
      api.setAnonymousMode()
      const { data } = await api.main.auth.logIn(member)

      const results = await Promise.allSettled([
        api.main.auth.refreshToken({ refreshToken: data.refreshToken }),
        api.main.auth.refreshToken({ refreshToken: data.refreshToken }),
      ])

      const accepted = results.filter((result) => result.status === "fulfilled")
      const rejected = results.filter((result) => result.status === "rejected")
      expect(accepted).toHaveLength(1)
      expect(rejected).toEqual([
        expect.objectContaining({
          reason: expect.objectContaining({
            response: expect.objectContaining({ status: 401 }),
          }),
        }),
      ])
      const next = await api.main.auth.refreshToken({
        refreshToken: accepted[0].value.data.refreshToken,
      })
      expect(next.status).toBe(201)
    })

    it.each(["logout", "password change"] as const)(
      "does not restore a refresh token revoked by %s while rotation is in flight",
      async (revocation) => {
        await api.setMemberMode()
        const { data } = await api.main.auth.logIn(member)
        const auth = ctx.app.get(AuthService)
        const hashToken = auth.generatedHashedPassword.bind(auth)
        const verified = createSignal()
        const resume = createSignal()
        const hasher = vi
          .spyOn(auth, "generatedHashedPassword")
          .mockImplementationOnce(async (refreshToken) => {
            verified.release()
            await resume.promise
            return hashToken(refreshToken)
          })
        const rotation = expectAppError(
          () => api.main.auth.refreshToken({ refreshToken: data.refreshToken }),
          AuthErrors.InValidRefreshToken,
        )

        try {
          await Promise.race([
            verified.promise,
            rotation.then(() => {
              throw new Error("Refresh ended before the revocation could be tested")
            }),
          ])
          if (revocation === "logout") {
            await api.main.auth.logout()
          } else {
            await api.main.auth.changeMyPassword({
              currentPassword: member.password,
              newPassword: "different-test-password",
            })
          }
        } finally {
          resume.release()
          await Promise.allSettled([rotation])
          hasher.mockRestore()
        }

        await rotation
        const row = await prisma.users.findUniqueOrThrow({ where: { username: member.username } })
        expect(row.refreshTokenHash).toBeNull()
      },
    )

    it("- InValidRefreshToken for a tampered token", async () => {
      api.setAnonymousMode()
      const { data } = await api.main.auth.logIn(member)

      // keep the JWT shape (3 segments) but break the signature
      const lastChar = data.refreshToken.slice(-1)
      const tampered = data.refreshToken.slice(0, -1) + (lastChar === "a" ? "b" : "a")

      await expectAppError(
        () => api.main.auth.refreshToken({ refreshToken: tampered }),
        AuthErrors.InValidRefreshToken,
      )
    })

    it("- UserIsNotAuthorized after logout (no stored refresh token)", async () => {
      api.setAnonymousMode()
      const { data } = await api.main.auth.logIn(member)

      // log the member out — this clears the stored refresh-token hash, so the
      // refresh token captured above can no longer be exchanged
      await api.setMemberMode()
      await api.main.auth.logout()
      api.setAnonymousMode()

      await expectAppError(
        () => api.main.auth.refreshToken({ refreshToken: data.refreshToken }),
        AuthErrors.UserIsNotAuthorized,
      )
    })

    it("- UserIsNotAuthorized when the account has been deactivated", async () => {
      api.setAnonymousMode()
      const { data } = await api.main.auth.logIn(member)

      await prisma.users.update({
        where: { username: member.username.toLowerCase() },
        data: { active: false },
      })

      await expectAppError(
        () => api.main.auth.refreshToken({ refreshToken: data.refreshToken }),
        AuthErrors.UserIsNotAuthorized,
      )
    })
  })

  /**
   * ! ------------------- !
   * ! | Token types       | !
   * ! ------------------- !
   *
   * Access and refresh tokens share the signing secret; only the `type` claim keeps one from
   * standing in for the other.
   */
  describe("Token types", () => {
    it("- UserIsNotAuthorized when a refresh token is sent as the bearer token", async () => {
      api.setAnonymousMode()
      const { data } = await api.main.auth.logIn(member)

      await expectAppError(
        () => api.main.user.me({ headers: { Authorization: `Bearer ${data.refreshToken}` } }),
        AuthErrors.UserIsNotAuthorized,
      )
    })

    it("- InValidRefreshToken when an access token is exchanged on refreshToken", async () => {
      api.setAnonymousMode()
      const { data } = await api.main.auth.logIn(member)

      await expectAppError(
        () => api.main.auth.refreshToken({ refreshToken: data.accessToken }),
        AuthErrors.InValidRefreshToken,
      )
    })

    it("+ the access token still authenticates", async () => {
      api.setAnonymousMode()
      const { data } = await api.main.auth.logIn(member)

      const { data: me } = await api.main.user.me({
        headers: { Authorization: `Bearer ${data.accessToken}` },
      })
      expect(me.username).toBe(member.username.toLowerCase())
    })
  })

  /**
   * ! ------------------- !
   * ! | Validation        | !
   * ! ------------------- !
   *
   * Each input DTO is rejected by the global `StandardSchemaValidationPipe` before the handler
   * runs (a `400` whose body keeps the filter defaults `code: 9999`,
   * `module: "AppModule"`). Guards run before pipes, so the guarded
   * `ChangePassword` case relies on the admin context seeded in `beforeEach`.
   */
  describe("Validation", () => {
    it("- 400 when LogIn is missing the password", async () => {
      api.setAnonymousMode()
      await expectValidationError(() =>
        api.main.auth.logIn({ username: admin.username } as unknown as LoginInput),
      )
    })

    it("- 400 when LogIn carries an unknown field (whitelist)", async () => {
      api.setAnonymousMode()
      await expectValidationError(() =>
        api.main.auth.logIn({ ...admin, role: "Admin" } as unknown as LoginInput),
      )
    })

    it("- 400 when Register is missing the username", async () => {
      api.setAnonymousMode()
      await expectValidationError(() =>
        api.main.auth.register({ name: "x", password: "y" } as unknown as RegisterInput),
      )
    })

    it("- 400 when ChangePassword targets a non-uuid id", async () => {
      await expectValidationError(() =>
        api.main.auth.changePassword({
          where: { id: "not-a-uuid" },
          data: { newPassword: "whatever" },
        } as unknown as ChangePasswordInput),
      )
    })

    it("- 400 when RefreshToken is not a JWT", async () => {
      api.setAnonymousMode()
      await expectValidationError(() =>
        api.main.auth.refreshToken({ refreshToken: "notajwt" } as unknown as RefreshTokenInput),
      )
    })

    it("- NulCharacterNotAllowed when a body field carries a NUL character", async () => {
      api.setAnonymousMode()
      await expectAppError(
        () => api.main.auth.logIn({ username: "adm\u0000in", password: admin.password }),
        PrismaErrors.NulCharacterNotAllowed,
      )
    })

    it("- 400 when ChangeMyPassword newPassword is too short", async () => {
      await api.setMemberMode()
      await expectValidationError(() =>
        api.main.auth.changeMyPassword({
          currentPassword: member.password,
          newPassword: "short",
        }),
      )
    })
  })
})
