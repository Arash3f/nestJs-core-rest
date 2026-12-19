import { Logger } from "@nestjs/common"
import { readFileSync } from "node:fs"
import { parseEnv } from "node:util"
import { envConfigSchema } from "@src/modules/config/model/env-config.model.js"
import { validateEnv } from "@src/modules/config/validate-env.js"

const sample = parseEnv(readFileSync(".env.test.sample", "utf8"))

describe("runtime environment configuration", () => {
  it("defaults to direct connections and bounded database timeouts", () => {
    const config = envConfigSchema.parse(sample)

    expect(config.TRUST_PROXY).toEqual([])
    expect(config.DATABASE_CONNECT_TIMEOUT_MS).toBe(5_000)
    expect(config.DATABASE_STATEMENT_TIMEOUT_MS).toBe(30_000)
  })

  it("accepts explicit proxy addresses and network ranges", () => {
    const config = envConfigSchema.parse({ ...sample, TRUST_PROXY: "10.0.0.8, 2001:db8::/64" })

    expect(config.TRUST_PROXY).toEqual(["10.0.0.8", "2001:db8::/64"])
  })

  it.each([
    ["TRUST_PROXY", "true"],
    ["TRUST_PROXY", "1"],
    ["SERVER_PORT", "65536"],
    ["JWT_REFRESH_EXPIRE", "0"],
    ["THROTTLE_TTL_MS", "1.5"],
    ["DATABASE_CONNECT_TIMEOUT_MS", "-1"],
    ["PASSWORD_HASH_PARALLELISM", "0"],
  ])("rejects an invalid %s", (key, value) => {
    const result = envConfigSchema.safeParse({ ...sample, [key]: value })

    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([key])
  })

  it("requires sufficient Argon2 memory for the configured parallelism", () => {
    const result = envConfigSchema.safeParse({
      ...sample,
      PASSWORD_HASH_MEMORY_COST: "15",
      PASSWORD_HASH_PARALLELISM: "2",
    })

    expect(result.error?.issues).toEqual([
      expect.objectContaining({ path: ["PASSWORD_HASH_MEMORY_COST"] }),
    ])
  })

  it("reports invalid configuration to the caller so startup can clean up", () => {
    const logger = vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined)
    try {
      expect(() => validateEnv({ ...sample, THROTTLE_LIMIT: "0" })).toThrow(
        "Invalid environment configuration",
      )
      expect(logger).toHaveBeenCalledWith(expect.stringContaining("THROTTLE_LIMIT"))
    } finally {
      logger.mockRestore()
    }
  })
})
