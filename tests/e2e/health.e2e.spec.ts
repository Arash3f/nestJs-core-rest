import axios from "axios"

import { createE2eApp, type E2eContext } from "./helpers/e2e-app.js"

describe("Health", () => {
  let ctx: E2eContext

  beforeAll(async () => {
    ctx = await createE2eApp()
  })

  afterAll(async () => {
    await ctx?.close()
  })

  it("reports database readiness and sends Helmet headers", async () => {
    const { data, headers, status } = await axios.get(`${ctx.baseUrl}/health`)

    expect(status).toBe(200)
    expect(data).toMatchObject({ status: "ok", database: "ok", timestamp: expect.any(String) })
    expect(Object.keys(data).sort()).toEqual(["database", "status", "timestamp"])
    expect(headers["x-content-type-options"]).toBe("nosniff")
    expect(headers["x-powered-by"]).toBeUndefined()
  })
})
