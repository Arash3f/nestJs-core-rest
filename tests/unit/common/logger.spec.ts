import { FileConsoleLogger } from "@src/common/logger/file-console.logger.js"
import { isNaturalError } from "@src/common/logger/is-natural-error.js"
import { sanitizeForLog } from "@src/common/logger/sanitize-for-log.js"
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "fs"
import { tmpdir } from "os"
import { join } from "path"

describe("isNaturalError", () => {
  it("treats AuthModule 401 as natural", () => {
    expect(
      isNaturalError({
        path: "/user/me",
        module: "AuthModule",
        statusCode: 401,
        message: "User is not authorized",
      }),
    ).toBe(true)
  })

  it("treats root 404 probes as natural", () => {
    expect(isNaturalError({ path: "/", module: "AppModule", statusCode: 404 })).toBe(true)
  })

  it("treats 404 scanners under the Swagger path as natural", () => {
    expect(
      isNaturalError({ path: "/api_docs/swagger.json", module: "AppModule", statusCode: 404 }),
    ).toBe(true)
    expect(
      isNaturalError({ path: "/reference/x", module: "AppModule", statusCode: 404 }, "reference"),
    ).toBe(true)
  })

  it("treats validation 400s, 500s and unstructured errors as unnatural", () => {
    expect(isNaturalError({ path: "/user/createUser", module: "AppModule", statusCode: 400 })).toBe(
      false,
    )
    expect(isNaturalError({ path: "/user/me", module: "AppModule", statusCode: 500 })).toBe(false)
    expect(isNaturalError("Seed service failed")).toBe(false)
    expect(isNaturalError(new Error("boom"))).toBe(false)
  })
})

describe("sanitizeForLog", () => {
  it("redacts sensitive keys at any depth, case-insensitively", () => {
    expect(
      sanitizeForLog({
        username: "admin",
        Password: "secret",
        nested: [{ refreshToken: "rt", newPassword: "x", keep: 1 }],
      }),
    ).toEqual({
      username: "admin",
      Password: "[REDACTED]",
      nested: [{ refreshToken: "[REDACTED]", newPassword: "[REDACTED]", keep: 1 }],
    })
  })

  it("does not mutate the input", () => {
    const body = { password: "secret" }
    sanitizeForLog(body)
    expect(body.password).toBe("secret")
  })

  it("truncates very large payloads", () => {
    const result = sanitizeForLog({ blob: "x".repeat(20_000) }) as Record<string, unknown>
    expect(result.truncated).toBe(true)
    expect(result.originalLength).toBeGreaterThan(20_000)
  })

  it("passes null and undefined through", () => {
    expect(sanitizeForLog(null)).toBeNull()
    expect(sanitizeForLog(undefined)).toBeUndefined()
  })
})

describe("FileConsoleLogger", () => {
  let logDir: string

  beforeEach(() => {
    logDir = mkdtempSync(join(tmpdir(), "file-logger-"))
  })

  afterEach(() => {
    vi.restoreAllMocks()
    rmSync(logDir, { recursive: true, force: true })
  })

  it("mirrors errors to the unnatural file unless they are routine noise", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true)
    vi.spyOn(process.stderr, "write").mockImplementation(() => true)
    const logger = new FileConsoleLogger(["log", "error"], { logDir })

    logger.log("booted")
    logger.error({ path: "/user/me", module: "AuthModule", statusCode: 401 })
    logger.error({ path: "/user/createUser", module: "AppModule", statusCode: 500 })
    await vi.waitFor(
      () => {
        const files = readdirSync(logDir)
        const appFile = files.find((file) => !file.includes("unnatural"))
        const unnaturalFile = files.find((file) => file.includes("unnatural"))
        if (!appFile || !unnaturalFile) throw new Error("Logger streams have not opened")

        const appLog = readFileSync(join(logDir, appFile), "utf8")
        const unnatural = readFileSync(join(logDir, unnaturalFile), "utf8")
        expect(appLog).toContain("booted")
        expect(appLog).toContain("AuthModule")
        expect(unnatural).not.toContain("AuthModule")
        expect(unnatural).toContain("/user/createUser")
      },
      { timeout: 2_000 },
    )
  })
})
