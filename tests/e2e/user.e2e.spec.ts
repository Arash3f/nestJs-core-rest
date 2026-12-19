import { AuthErrors } from "@src/modules/auth/constants/errors.js"
import type { PrismaService } from "@src/modules/prisma/prisma.service.js"
import { UserErrors } from "@src/modules/user/constants/errors.js"
import type { CreateUserInput, UpdateUserInput } from "swagger/Api.js"

import { expectAppError, expectValidationError } from "./helpers/assert-error.js"
import { createE2eApp, type E2eContext } from "./helpers/e2e-app.js"
import { TestApiCaller } from "./helpers/test-utils.js"

describe("User", () => {
  let api: TestApiCaller
  let ctx: E2eContext
  let prisma: PrismaService

  /**
   * * FakeId used for not-found / empty-filter tests (valid UUID shape)
   */
  const FAKEID = "98a753df-bf91-45f0-914f-35acd9966ad5"

  /** The admin (`Role.Admin`) fixture username, from the validated env config. */
  let adminUsername: string
  /** The member (`Role.Member`) fixture username, from the validated env config. */
  let memberUsername: string

  const mockUser = {
    name: "John Doe",
    username: "John.Doe",
    password: "Sup3rS3cret!",
    role: "Member",
  } as const

  beforeAll(async () => {
    ctx = await createE2eApp()
    prisma = ctx.prisma
    api = new TestApiCaller(ctx)
    const { apiConfig } = ctx

    adminUsername = apiConfig.defaultSuperUser.username.toLowerCase()
    memberUsername = apiConfig.defaultMemberUser.username.toLowerCase()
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
   * ! | Me                | !
   * ! ------------------- !
   */
  describe("Me", () => {
    it("+ returns the authenticated admin user", async () => {
      const { data } = await api.main.user.me()

      expect(data.id).toBeDefined()
      expect(data.username).toBe(adminUsername)
      expect(data.role).toBe("Admin")
      expect(data.active).toBe(true)
      expect(typeof data.createdDate).toBe("string")
      expect(typeof data.updatedDate).toBe("string")
    })

    it("+ returns the authenticated member user", async () => {
      await api.setMemberMode()

      const { data } = await api.main.user.me()

      expect(data.username).toBe(memberUsername)
      expect(data.role).toBe("Member")
    })

    it("- UserIsNotAuthorized for an anonymous request", async () => {
      api.setAnonymousMode()

      await expectAppError(() => api.main.user.me(), AuthErrors.UserIsNotAuthorized)
    })
  })

  /**
   * ! ------------------- !
   * ! | UpdateMe          | !
   * ! ------------------- !
   */
  describe("UpdateMe", () => {
    it("+ lets a member change their own name and username", async () => {
      await api.setMemberMode()

      const { data, status } = await api.main.user.updateMe({
        name: "Renamed",
        username: "Renamed.Member",
      })

      expect(status).toBe(201)
      expect(data.name).toBe("Renamed")
      // username is stored lower-cased
      expect(data.username).toBe("renamed.member")
      // role/active are untouched (not editable through updateMe)
      expect(data.role).toBe("Member")
      expect(data.active).toBe(true)
    })

    it("- UsernameIsDuplicated when taking another user's username", async () => {
      await api.setMemberMode()

      await expectAppError(
        () => api.main.user.updateMe({ username: adminUsername }),
        UserErrors.UsernameIsDuplicated,
      )
    })

    it("- UserIsNotAuthorized for an anonymous request", async () => {
      api.setAnonymousMode()

      await expectAppError(
        () => api.main.user.updateMe({ name: "x" }),
        AuthErrors.UserIsNotAuthorized,
      )
    })
  })

  /**
   * ! ------------------- !
   * ! | CreateUser        | !
   * ! ------------------- !
   */
  describe("CreateUser", () => {
    it("+ creates a user and persists it (username lower-cased)", async () => {
      const { data } = await api.main.user.createUser(mockUser)

      expect(data.id).toBeDefined()
      expect(data.name).toBe(mockUser.name)
      expect(data.username).toBe(mockUser.username.toLowerCase())
      expect(data.role).toBe("Member")
      expect(data.active).toBe(true)

      const persisted = await prisma.users.findUniqueOrThrow({ where: { id: data.id } })
      expect(persisted.username).toBe(mockUser.username.toLowerCase())
    })

    it("+ can create an Admin", async () => {
      const { data } = await api.main.user.createUser({
        ...mockUser,
        username: "second.admin",
        role: "Admin",
      })

      expect(data.role).toBe("Admin")
    })

    it("- UsernameIsDuplicated for an existing username", async () => {
      await expectAppError(
        () => api.main.user.createUser({ ...mockUser, username: memberUsername }),
        UserErrors.UsernameIsDuplicated,
      )
    })

    it("- UserIsNotAuthorized for an anonymous request", async () => {
      api.setAnonymousMode()

      await expectAppError(() => api.main.user.createUser(mockUser), AuthErrors.UserIsNotAuthorized)
    })

    it("- AccessDenied for a non-admin member", async () => {
      await api.setMemberMode()

      await expectAppError(() => api.main.user.createUser(mockUser), AuthErrors.AccessDenied)
    })
  })

  /**
   * ! ------------------- !
   * ! | ReadUsers         | !
   * ! ------------------- !
   */
  describe("ReadUsers", () => {
    it("+ returns the two seeded users with no filter", async () => {
      const { data } = await api.main.user.readUsers()

      expect(data.count).toBe(2)
      expect(data.data.length).toBe(2)
    })

    it("- AccessDenied for a non-admin member", async () => {
      await api.setMemberMode()

      await expectAppError(() => api.main.user.readUsers(), AuthErrors.AccessDenied)
    })

    it("+ filters by username (case-insensitive contains)", async () => {
      const { data } = await api.main.user.readUsers({
        username: adminUsername.toUpperCase(),
      })

      expect(data.count).toBe(1)
      expect(data.data[0].username).toBe(adminUsername)
    })

    it("+ filters by role", async () => {
      const { data } = await api.main.user.readUsers({ role: "Admin" })

      expect(data.count).toBe(1)
      expect(data.data[0].role).toBe("Admin")
    })

    it("+ filters by the active flag", async () => {
      await prisma.users.update({
        where: { username: memberUsername },
        data: { active: false },
      })

      const { data: actives } = await api.main.user.readUsers({ active: true })
      expect(actives.count).toBe(1)
      expect(actives.data[0].username).toBe(adminUsername)

      const { data: inactives } = await api.main.user.readUsers({ active: false })
      expect(inactives.count).toBe(1)
      expect(inactives.data[0].username).toBe(memberUsername)
    })

    it("+ paginates results", async () => {
      const { data: page1 } = await api.main.user.readUsers({
        take: 1,
        skip: 0,
      })
      expect(page1.count).toBe(2)
      expect(page1.data.length).toBe(1)

      const { data: page2 } = await api.main.user.readUsers({
        take: 1,
        skip: 1,
      })
      expect(page2.data.length).toBe(1)
      expect(page2.data[0].id).not.toBe(page1.data[0].id)
    })

    it("+ keeps pages deterministic when the requested sort values tie", async () => {
      await prisma.users.updateMany({ data: { name: "Same name" } })
      const usersById = await prisma.users.findMany({
        select: { id: true },
        orderBy: { id: "asc" },
      })

      const first = await api.main.user.readUsers({ sortField: "name", take: 1 })
      const second = await api.main.user.readUsers({ sortField: "name", take: 1, skip: 1 })

      expect([first.data.count, second.data.count]).toEqual([2, 2])
      expect([...first.data.data, ...second.data.data].map((row) => row.id)).toEqual(
        usersById.map((row) => row.id),
      )
    })

    it("+ sorts by username ascending and descending", async () => {
      const { data: asc } = await api.main.user.readUsers({
        sortField: "username",
        sortDescending: false,
      })
      const ascNames = asc.data.map((u) => u.username)
      expect(ascNames).toEqual([...ascNames].sort())

      const { data: desc } = await api.main.user.readUsers({
        sortField: "username",
        sortDescending: true,
      })
      const descNames = desc.data.map((u) => u.username)
      expect(descNames).toEqual([...ascNames].reverse())
    })

    it("+ empty result for an unknown filter", async () => {
      const { data } = await api.main.user.readUsers({ id: FAKEID })
      expect(data.count).toBe(0)
      expect(data.data).toHaveLength(0)
    })

    it("- UserIsNotAuthorized for an anonymous request", async () => {
      api.setAnonymousMode()

      await expectAppError(() => api.main.user.readUsers(), AuthErrors.UserIsNotAuthorized)
    })
  })

  /**
   * ! ------------------- !
   * ! | UpdateUser        | !
   * ! ------------------- !
   */
  describe("UpdateUser", () => {
    it("+ updates fields (name, active, role, username lower-cased)", async () => {
      const { data: created } = await api.main.user.createUser(mockUser)

      const { data: updated, status } = await api.main.user.updateUser({
        where: { id: created.id },
        data: { name: "Jane Roe", active: false, role: "Admin", username: "Jane.Roe" },
      })

      expect(status).toBe(201)
      expect(updated.id).toBe(created.id)
      expect(updated.name).toBe("Jane Roe")
      expect(updated.active).toBe(false)
      expect(updated.role).toBe("Admin")
      expect(updated.username).toBe("jane.roe")
    })

    it("- UserNotFound for an unknown id", async () => {
      await expectAppError(
        () => api.main.user.updateUser({ where: { id: FAKEID }, data: { name: "x" } }),
        UserErrors.UserNotFound,
      )
    })

    it("- UsernameIsDuplicated when colliding with another user", async () => {
      const member = await prisma.users.findUniqueOrThrow({ where: { username: memberUsername } })

      await expectAppError(
        () =>
          api.main.user.updateUser({
            where: { id: member.id },
            data: { username: adminUsername },
          }),
        UserErrors.UsernameIsDuplicated,
      )
    })

    it("- AccessDenied for a non-admin member", async () => {
      const { data: created } = await api.main.user.createUser(mockUser)
      await api.setMemberMode()

      await expectAppError(
        () => api.main.user.updateUser({ where: { id: created.id }, data: { name: "x" } }),
        AuthErrors.AccessDenied,
      )
    })
  })

  /**
   * ! ------------------- !
   * ! | DeleteUser        | !
   * ! ------------------- !
   */
  describe("DeleteUser", () => {
    it("+ soft-deletes a user (sets active to false)", async () => {
      const { data: created } = await api.main.user.createUser(mockUser)

      const { data: res } = await api.main.user.deleteUser(created.id)
      expect(res.success).toBe(true)

      const persisted = await prisma.users.findUniqueOrThrow({ where: { id: created.id } })
      expect(persisted.active).toBe(false)
      expect(persisted.refreshTokenHash).toBeNull()
    })

    it("- revokes refresh tokens when a user is soft-deleted", async () => {
      const { data: created } = await api.main.user.createUser(mockUser)

      api.setAnonymousMode()
      const { data: session } = await api.main.auth.logIn({
        username: mockUser.username,
        password: mockUser.password,
      })
      await api.setAdminMode()

      await api.main.user.deleteUser(created.id)

      api.setAnonymousMode()
      await expectAppError(
        () => api.main.auth.refreshToken({ refreshToken: session.refreshToken }),
        AuthErrors.UserIsNotAuthorized,
      )
    })

    it("- UserNotFound for an unknown id", async () => {
      await expectAppError(() => api.main.user.deleteUser(FAKEID), UserErrors.UserNotFound)
    })

    it("- AccessDenied for a non-admin member", async () => {
      const { data: created } = await api.main.user.createUser(mockUser)
      await api.setMemberMode()

      await expectAppError(() => api.main.user.deleteUser(created.id), AuthErrors.AccessDenied)
    })
  })

  /**
   * ! ------------------- !
   * ! | Validation        | !
   * ! ------------------- !
   */
  describe("Validation", () => {
    it("- 400 when CreateUser is missing the role", async () => {
      await expectValidationError(() =>
        api.main.user.createUser({
          name: "x",
          username: "x.user",
          password: "y",
        } as unknown as CreateUserInput),
      )
    })

    it("- 400 when CreateUser carries an unknown field (whitelist)", async () => {
      await expectValidationError(() =>
        api.main.user.createUser({ ...mockUser, extra: true } as unknown as CreateUserInput),
      )
    })

    it("- 400 for a non-uuid id filter on ReadUsers", async () => {
      await expectValidationError(() => api.main.user.readUsers({ id: "not-a-uuid" }))
    })

    it("- 400 for an unknown filter field on ReadUsers (whitelist)", async () => {
      await expectValidationError(() => api.main.user.readUsers({ foo: "bar" } as never))
    })

    it("- 400 when ReadUsers pagination take exceeds the maximum", async () => {
      await expectValidationError(() => api.main.user.readUsers({ take: 999 }))
    })

    it.each([{ take: 1.5 }, { skip: 0.5 }, { skip: -1 }])(
      "- 400 when pagination is not a nonnegative integer (%o)",
      async (query) => {
        await expectValidationError(() => api.main.user.readUsers(query))
      },
    )

    it("- 400 when UpdateUser targets a non-uuid id", async () => {
      await expectValidationError(() =>
        api.main.user.updateUser({
          where: { id: "not-a-uuid" },
          data: { name: "x" },
        } as unknown as UpdateUserInput),
      )
    })
  })
})
