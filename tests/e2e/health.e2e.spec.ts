import type { EnvConfigService } from "@src/modules/config/env-config.service.js"
import { TestApiCaller } from "@src/tests/e2e/helpers/test-utils.js"
import type { INestApplication } from "@nestjs/common"
import axios from "axios"

import { createE2eApp } from "@src/tests/e2e/helpers/e2e-app.js"

describe("Health", () => {
  const api = new TestApiCaller()
  let app: INestApplication
  let apiConfig: EnvConfigService

  beforeAll(async () => {
    const ctx = await createE2eApp()
    app = ctx.app
    apiConfig = ctx.apiConfig
    api.setApiConfig(apiConfig)
  })

  afterAll(async () => {
    await app.close()
  })

  it("+ returns ok status without authentication", async () => {
    const { data, status } = await axios.get(
      `http://${apiConfig.serverAddress}:${apiConfig.serverPort}/health`,
    )

    expect(status).toBe(200)
    expect(data).toMatchObject({ status: "ok", database: "ok" })
    expect(typeof data.timestamp).toBe("string")
    // the response whitelist emits exactly the HealthOutput fields
    expect(Object.keys(data).sort()).toEqual(["database", "status", "timestamp"])
  })

  it("+ sends the helmet security headers", async () => {
    const { headers } = await axios.get(
      `http://${apiConfig.serverAddress}:${apiConfig.serverPort}/health`,
    )

    expect(headers["x-content-type-options"]).toBe("nosniff")
    expect(headers["x-powered-by"]).toBeUndefined()
  })
})
